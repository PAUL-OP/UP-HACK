"""POST /api/motif: photo in, clean motif out.

Steps: check the upload -> Gemini finds the motif -> our code crops it
-> Gemini redraws it clean and flat -> save -> respond.
If anything in the live path fails or takes too long, we return a saved
result with source "saved". Our own sample photos always use their saved motif,
so they are quick and use no Gemini quota.
"""

import asyncio
import logging

import cv2
import numpy as np

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.config import settings
from app.motif import gemini, saved, storage
from app.motif.crop import CropError, crop_motif, flatten_motif
from app.motif.validate import MAX_BYTES, UploadError, check_upload
from app.schemas import MotifResponse

logger = logging.getLogger(__name__)

router = APIRouter(tags=["motif"])

# Hard limit on each blocking step, in addition to the SDK's own timeout.
FIND_LIMIT_S = gemini.FIND_TIMEOUT_S + 5
CLEAN_LIMIT_S = gemini.CLEAN_TIMEOUT_S + 5


def _decode_clean_image(data: bytes) -> np.ndarray:
    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None or min(image.shape[:2]) < 32:
        raise gemini.MotifAIError("Gemini returned an image we cannot read")
    return image


async def _live_response(photo: bytes, image, mime: str) -> MotifResponse:
    """The live path.

    Gemini finds the motif and our code crops it. Then we try Gemini's image
    model to redraw it clean and flat; if that fails (for example on Free Tier
    where image generation quota is 0), we flatten the real crop with OpenCV.
    """
    found = await asyncio.wait_for(
        asyncio.to_thread(gemini.find_motif, photo, mime), timeout=FIND_LIMIT_S
    )
    motif = crop_motif(image, found.box_2d)

    clean = None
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
        clean = flatten_motif(motif)

    design_id = storage.new_design_id()
    storage.save_motif(design_id, clean)
    return MotifResponse(
        design_id=design_id,
        motif_name=found.motif_name,
        motif_url=storage.motif_url(design_id),
        confidence=round(max(0.0, min(1.0, found.confidence)), 2),
        source="live",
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
    )


@router.post("/motif", response_model=MotifResponse)
async def create_motif(image: UploadFile = File(...)) -> MotifResponse:
    # Read one byte more than the limit so we can tell if the file is too big.
    photo = await image.read(MAX_BYTES + 1)
    try:
        image, mime = check_upload(photo)
    except UploadError as error:
        raise HTTPException(status_code=400, detail=str(error))

    if saved.is_sample_photo(photo):
        return _saved_response(photo)

    if not settings.gemini_api_key:
        logger.warning("motif: GEMINI_API_KEY not set, using saved result")
        return _saved_response(photo)

    try:
        return await _live_response(photo, image, mime)
    except asyncio.TimeoutError:
        logger.warning("motif: Gemini took too long, using saved result")
    except (gemini.MotifAIError, CropError) as error:
        logger.warning("motif: live path failed (%s), using saved result", error)
    except Exception as error:
        logger.exception("motif: unexpected error (%s), using saved result",
                         type(error).__name__)
    return _saved_response(photo)


@router.get("/motif/{design_id}/image")
def get_motif_image(design_id: str) -> FileResponse:
    path = storage.ensure_motif_path(design_id)
    if path is None:
        raise HTTPException(status_code=404, detail="Motif not found")
    return FileResponse(path, media_type="image/png")
