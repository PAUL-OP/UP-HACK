"""Check a picture and make a clean, small JPEG of it."""

import cv2
import numpy as np

from app.motif.validate import MAX_PIXELS, UploadError, check_upload

MAX_SIDE = 1280
CARD_SIDE = 560  # wide enough for one card on a sharp phone screen


def _pixels(data: bytes) -> int:
    """How big the header says the picture is. A tiny file can unpack to gigabytes, so
    this is read before anything is unpacked. 0 if the header cannot be read."""
    if data.startswith(b"\x89PNG"):
        return int.from_bytes(data[16:20], "big") * int.from_bytes(data[20:24], "big")
    at = 2
    while at + 9 < len(data) and data[at] == 0xFF:  # JPEG: a list of parts, one has the size
        kind = data[at + 1]
        if 0xC0 <= kind <= 0xCF and kind not in (0xC4, 0xC8, 0xCC):
            return int.from_bytes(data[at + 5:at + 7], "big") * int.from_bytes(data[at + 7:at + 9], "big")
        at += 1 if kind == 0xFF else 2 + int.from_bytes(data[at + 2:at + 4], "big")
    return 0


def clean_picture(data: bytes) -> bytes | None:
    """Drawn again from its pixels: a hidden place, a script or anything else in the file
    does not survive. None if it is not a usable JPG or PNG."""
    if not 0 < _pixels(data) <= MAX_PIXELS:
        return None
    try:
        picture, _ = check_upload(data)
        scale = MAX_SIDE / max(picture.shape[:2])
        if scale < 1:
            size = (max(1, round(picture.shape[1] * scale)), max(1, round(picture.shape[0] * scale)))
            picture = cv2.resize(picture, size, interpolation=cv2.INTER_AREA)
        ok, jpeg = cv2.imencode(".jpg", picture, [cv2.IMWRITE_JPEG_QUALITY, 82])
    except (UploadError, cv2.error):
        return None
    return jpeg.tobytes() if ok else None


def card_picture(jpeg: bytes) -> bytes | None:
    """A small WebP of one of our own pictures, for lists. None if it cannot be read."""
    picture = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
    if picture is None:
        return None
    scale = min(1, CARD_SIDE / max(picture.shape[:2]))
    size = (max(1, round(picture.shape[1] * scale)), max(1, round(picture.shape[0] * scale)))
    ok, small = cv2.imencode(".webp", cv2.resize(picture, size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
    return small.tobytes() if ok else None
