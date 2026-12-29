"""Check an uploaded photo before we spend any AI calls on it."""

import cv2
import numpy as np

MAX_BYTES = 8 * 1024 * 1024  # 8 MB
MAX_PIXELS = 40_000_000  # protects against huge images that would eat memory

# The first bytes of a file tell us its real type, whatever its name says.
JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


class UploadError(ValueError):
    """The upload is not a usable JPG or PNG. The message is safe to show."""


def detect_mime(data: bytes) -> str:
    if data.startswith(JPEG_MAGIC):
        return "image/jpeg"
    if data.startswith(PNG_MAGIC):
        return "image/png"
    raise UploadError("Please upload a JPG or PNG photo.")


def check_upload(data: bytes) -> tuple[np.ndarray, str]:
    """Return the decoded image (BGR) and its MIME type, or raise UploadError."""
    if not data:
        raise UploadError("The file is empty.")
    if len(data) > MAX_BYTES:
        raise UploadError("The photo is too large. The limit is 8 MB.")

    mime = detect_mime(data)

    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise UploadError("The photo could not be read. Please try another one.")

    height, width = image.shape[:2]
    if height * width > MAX_PIXELS:
        raise UploadError("The photo has too many pixels. Please use a smaller one.")
    if height < 64 or width < 64:
        raise UploadError("The photo is too small. Please use a larger one.")

    return image, mime
