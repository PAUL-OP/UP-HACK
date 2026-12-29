"""POST /api/motif: photo in, clean motif out.

Steps: check the upload -> (live AI steps, added next) -> save -> respond.
If anything in the live path fails, we return a saved result with
source "saved".
"""

import logging

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.motif import saved, storage
from app.motif.validate import MAX_BYTES, UploadError, check_upload
from app.schemas import MotifResponse

logger = logging.getLogger(__name__)

router = APIRouter(tags=["motif"])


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
        check_upload(photo)
    except UploadError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return _saved_response(photo)


@router.get("/motif/{design_id}/image")
def get_motif_image(design_id: str) -> FileResponse:
    if not storage.is_valid_design_id(design_id):
        raise HTTPException(status_code=404, detail="Motif not found")
    path = storage.motif_path(design_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Motif not found")
    return FileResponse(path, media_type="image/png")
