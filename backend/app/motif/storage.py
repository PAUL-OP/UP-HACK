"""Save and load motif images on local disk.

Each motif is stored as backend/data/motifs/<design_id>.png.
The chart code (Lakshya) can load a motif with `load_motif(design_id)`.

Note: disk on Render is wiped on each deploy. Moving this to Supabase Storage
is part of the orders/database step.
"""

import re
import uuid
from pathlib import Path

import cv2
import numpy as np

from app.orders import cloud_files

DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "motifs"

_ID_PATTERN = re.compile(r"^[a-f0-9]{32}$")


def new_design_id() -> str:
    return uuid.uuid4().hex


def is_valid_design_id(design_id: str) -> bool:
    return bool(_ID_PATTERN.match(design_id))


def motif_path(design_id: str) -> Path:
    if not is_valid_design_id(design_id):
        raise ValueError("Invalid design id")
    return DATA_DIR / f"{design_id}.png"


def motif_url(design_id: str) -> str:
    """Path the frontend can load. Prefix it with the API base URL."""
    return f"/api/motif/{design_id}/image"


def save_motif(design_id: str, image: np.ndarray) -> Path:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = motif_path(design_id)
    ok, encoded = cv2.imencode(".png", image)
    if not ok:
        raise RuntimeError("Could not encode motif as PNG")
    path.write_bytes(encoded.tobytes())
    cloud_files.upload_bytes(f"motifs/{design_id}.png", encoded.tobytes(), "image/png")
    return path


def ensure_motif_path(design_id: str) -> Path | None:
    """Return the local PNG path, restoring it from Supabase Storage if wiped."""
    if not is_valid_design_id(design_id):
        return None
    path = motif_path(design_id)
    if path.exists():
        return path
    data = cloud_files.download_bytes(f"motifs/{design_id}.png")
    if data is None:
        return None
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def load_motif(design_id: str) -> np.ndarray | None:
    """Return the motif as a BGR image, or None if it does not exist."""
    path = ensure_motif_path(design_id)
    if path is None:
        return None
    return cv2.imread(str(path), cv2.IMREAD_COLOR)
