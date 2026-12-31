"""Saved results, used when a live Gemini call fails or takes too long.

backend/app/motif/saved/index.json maps the SHA-256 of a tested photo to a
saved clean motif:

    {"<sha256>": {"motif_name": "...", "confidence": 0.9, "file": "x.png"}}

If the uploaded photo is not one of the tested photos, we return a sample
motif drawn by our own code. It is clearly named "Sample motif" so it is never
mistaken for a real result.
"""

import hashlib
import json
import math
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

SAVED_DIR = Path(__file__).resolve().parent / "saved"
INDEX_FILE = SAVED_DIR / "index.json"

SAMPLE_NAME = "Sample motif (saved, not from your photo)"


@dataclass
class SavedResult:
    motif_name: str
    confidence: float
    image: np.ndarray


def photo_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _load_index() -> dict:
    if not INDEX_FILE.exists():
        return {}
    try:
        return json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def draw_sample_motif(size: int = 512) -> np.ndarray:
    """A simple flat 8-petal rosette on a plain cream background."""
    image = np.full((size, size, 3), (220, 240, 250), dtype=np.uint8)  # cream (BGR)
    centre = (size // 2, size // 2)
    maroon = (40, 30, 130)
    gold = (40, 160, 210)
    green = (60, 110, 40)

    for i in range(8):
        angle = i * math.pi / 4
        x = int(centre[0] + math.cos(angle) * size * 0.25)
        y = int(centre[1] + math.sin(angle) * size * 0.25)
        cv2.ellipse(image, (x, y), (size // 9, size // 18),
                    math.degrees(angle), 0, 360, maroon, -1)
    cv2.circle(image, centre, size // 6, gold, -1)
    cv2.circle(image, centre, size // 14, green, -1)
    return image


def is_sample_photo(photo: bytes) -> bool:
    """True only for our own sample photos (index entries with "sample_photo")."""
    entry = _load_index().get(photo_hash(photo), {})
    return "sample_photo" in entry and (SAVED_DIR / entry["file"]).exists()


def find_saved(photo: bytes) -> SavedResult:
    entry = _load_index().get(photo_hash(photo))
    if entry:
        image = cv2.imread(str(SAVED_DIR / entry["file"]), cv2.IMREAD_COLOR)
        if image is not None:
            return SavedResult(entry["motif_name"], float(entry["confidence"]), image)
    return SavedResult(SAMPLE_NAME, 0.0, draw_sample_motif())
