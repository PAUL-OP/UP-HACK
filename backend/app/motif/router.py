"""POST /api/motif: photo in, clean motif out.

- Optional form field `box`: "ymin,xmin,ymax,xmax" (whole numbers 0-1000).
  When given, skips AI and crops that exact rectangle with no extra margin
  (even for sample photos), returning source="photo", confidence=0.
- Without `box`: our 3 public-domain sample photos return their saved motif
  instantly (source="saved", box_2d=None).
- For any other photo without `box`: races Gemini models for up to 20s total,
  crops with GrabCut (falling back to full rectangle if <8% or >93%), and
  flattens colours with OpenCV. AI image redraw is optional and off by default.
- If AI fails or times out: uses the middle 80% of the user's own photo
  (source="photo", name="Your design", confidence=0, box_2d=[100,100,900,900]).
  Never returns the generic flower for a readable photo.
"""

import asyncio
import logging
from typing import Optional

import cv2
import numpy as np

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse

from app.config import settings
from app.motif import gemini, saved, storage
from app.motif.crop import (
    MIDDLE_BOX,
    CropError,
    crop_motif,
    flatten_motif,
    parse_box_param,
)
from app.motif.validate import MAX_BYTES, UploadError, check_upload
from app.schemas import MotifResponse

logger = logging.getLogger(__name__)

router = APIRouter(tags=["motif"])

USER_DESIGN_NAME = "Your design"

# Hard limit on each blocking step, in addition to the SDK's own timeout.
FIND_LIMIT_S = gemini.FIND_TIMEOUT_S + 2
CLEAN_LIMIT_S = gemini.CLEAN_TIMEOUT_S + 5


def _decode_clean_image(data: bytes) -> np.ndarray:
    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None or min(image.shape[:2]) < 32:
        raise gemini.MotifAIError("Gemini returned an image we cannot read")
    return image


def _photo_response(image: np.ndarray, box_2d: list[int]) -> MotifResponse:
    """Crop the exact rectangle (no extra margin, no GrabCut/oval) and flatten."""
    motif = crop_motif(image, box_2d, margin=0.0)
    clean = flatten_motif(motif, keep_full_rect=True)
    design_id = storage.new_design_id()
    storage.save_motif(design_id, clean)
    return MotifResponse(
        design_id=design_id,
        motif_name=USER_DESIGN_NAME,
        motif_url=storage.motif_url(design_id),
        confidence=0.0,
        source="photo",
        box_2d=list(box_2d),
    )


async def _live_response(photo: bytes, image: np.ndarray, mime: str) -> MotifResponse:
    """Race Gemini models to find the motif, crop with GrabCut, flatten colours."""
    found = await asyncio.wait_for(
        asyncio.to_thread(gemini.find_motif, photo, mime), timeout=FIND_LIMIT_S
    )
    box_2d = [int(max(0, min(1000, v))) for v in found.box_2d]
    motif = crop_motif(image, box_2d)

    clean = None
    if gemini.ENABLE_AI_CLEAN:
        ok, crop_png = cv2.imencode(".png", motif)
        if ok:
            try:
                clean_bytes = await asyncio.wait_for(
                    asyncio.to_thread(gemini.clean_motif, crop_png.tobytes()),
                    timeout=CLEAN_LIMIT_S,
                )
                clean = _decode_clean_image(clean_bytes)
            except asyncio.TimeoutError:
                logger.warning("motif: Gemini clean step timed out, using OpenCV cleanup")
            except gemini.MotifAIError as error:
                logger.warning("motif: Gemini clean step unavailable (%s), using OpenCV cleanup", error)

    if clean is None:
        clean = flatten_motif(motif, keep_full_rect=False)

    design_id = storage.new_design_id()
    storage.save_motif(design_id, clean)
    return MotifResponse(
        design_id=design_id,
        motif_name=found.motif_name,
        motif_url=storage.motif_url(design_id),
        confidence=round(max(0.0, min(1.0, found.confidence)), 2),
        source="live",
        box_2d=box_2d,
    )


def _saved_response(photo: bytes) -> MotifResponse:
    result = saved.find_saved(photo)
    design_id = storage.new_design_id()
    storage.save_motif(design_id, result.image)
    return MotifResponse(
        design_id=design_id,
        motif_name=result.motif_name,
        motif_url=storage.motif_url(design_id),
        confidence=result.confidence,
        source="saved",
        box_2d=None,
    )


@router.post("/motif", response_model=MotifResponse)
async def create_motif(
    request: Request,
    image: UploadFile = File(...),
    box: Optional[str] = Form(default=None),
) -> MotifResponse:
    # FastAPI turns an empty multipart field (box="") into None; detect it explicitly.
    if box is None:
        form = await request.form()
        if "box" in form:
            raise HTTPException(
                status_code=400,
                detail="box must be four whole numbers: ymin,xmin,ymax,xmax.",
            )

    # Validate the optional user box before doing any work.
    user_box: Optional[list[int]] = None
    if box is not None:
        try:
            user_box = parse_box_param(box)
        except CropError as error:
            raise HTTPException(status_code=400, detail=str(error))

    # Read one byte more than the limit so we can tell if the file is too big.
    photo = await image.read(MAX_BYTES + 1)
    try:
        decoded, mime = check_upload(photo)
    except UploadError as error:
        raise HTTPException(status_code=400, detail=str(error))

    # With a user's box, skip AI and samples: crop exact rectangle, no margin.
    if user_box is not None:
        try:
            return _photo_response(decoded, user_box)
        except CropError as error:
            raise HTTPException(status_code=400, detail=str(error))

    # Our 3 public-domain samples stay instant without a box.
    if saved.is_sample_photo(photo):
        return _saved_response(photo)

    if not settings.gemini_api_key:
        logger.warning("motif: GEMINI_API_KEY not set, using middle 80%% of photo")
        return _photo_response(decoded, MIDDLE_BOX)

    try:
        return await _live_response(photo, decoded, mime)
    except asyncio.TimeoutError:
        logger.warning("motif: Gemini took too long, using middle 80%% of photo")
    except (gemini.MotifAIError, CropError) as error:
        logger.warning("motif: live path failed (%s), using middle 80%% of photo", error)
    except Exception as error:
        logger.exception("motif: unexpected error (%s), using middle 80%% of photo",
                         type(error).__name__)
    return _photo_response(decoded, MIDDLE_BOX)


@router.get("/motif/{design_id}/image")
def get_motif_image(design_id: str) -> FileResponse:
    path = storage.ensure_motif_path(design_id)
    if path is None:
        raise HTTPException(status_code=404, detail="Motif not found")
    return FileResponse(path, media_type="image/png")
