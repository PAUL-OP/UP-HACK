"""Save and load finished charts on local disk.

Each chart has three files in backend/data/charts/:
    <chart_id>.json           everything in the API reply
    <chart_id>_preview.png    the carpet, one pixel per knot
    <chart_id>_image.png      the knot chart with grid lines

Orders can load a chart with `load_chart(chart_id)`.

Note: disk on Render is wiped on each deploy, so old image addresses stop
working then. Moving the images to Supabase Storage would fix that.
"""

import re
import uuid
from pathlib import Path

import cv2

from app.orders import cloud_files
from app.schemas import ChartResponse

DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "charts"

IMAGE_KINDS = ("preview", "image")
PNG_OPTIONS = [cv2.IMWRITE_PNG_COMPRESSION, 6]  # no loss, about 40 times smaller


def new_chart_id() -> str:
    return uuid.uuid4().hex


def is_valid_chart_id(chart_id: str) -> bool:
    """Only our own ids are allowed, so an id can never point to another file."""
    return re.fullmatch(r"[a-f0-9]{32}", chart_id) is not None


def image_url(chart_id: str, kind: str) -> str:
    """Path the frontend can load. Prefix it with the API base URL."""
    return f"/api/chart/{chart_id}/{kind}"


def image_path(chart_id: str, kind: str) -> Path | None:
    """Return the image file (restoring from Supabase Storage if wiped), or None."""
    if not is_valid_chart_id(chart_id) or kind not in IMAGE_KINDS:
        return None
    path = DATA_DIR / f"{chart_id}_{kind}.png"
    if path.exists():
        return path
    data = cloud_files.download_bytes(f"charts/{chart_id}_{kind}.png")
    if data is None:
        return None
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def save_chart(chart: ChartResponse, preview, image) -> None:
    """Save the two pictures, then the details (locally and to Supabase Storage)."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for kind, picture in zip(IMAGE_KINDS, (preview, image)):
        ok, encoded = cv2.imencode(".png", picture, PNG_OPTIONS)
        if not ok:
            raise OSError(f"Could not encode the chart {kind} as PNG")
        raw = encoded.tobytes()
        (DATA_DIR / f"{chart.chart_id}_{kind}.png").write_bytes(raw)
        cloud_files.upload_bytes(f"charts/{chart.chart_id}_{kind}.png", raw, "image/png")
    # The details go last: a chart that can be loaded always has its pictures.
    details = DATA_DIR / f"{chart.chart_id}.json"
    details_text = chart.model_dump_json(indent=2)
    details.write_text(details_text, encoding="utf-8")
    cloud_files.upload_bytes(
        f"charts/{chart.chart_id}.json",
        details_text.encode("utf-8"),
        "application/json",
    )


def load_chart(chart_id: str) -> ChartResponse | None:
    """Return a saved chart (restoring from Supabase Storage if wiped), or None."""
    if not is_valid_chart_id(chart_id):
        return None
    details = DATA_DIR / f"{chart_id}.json"
    if not details.exists():
        data = cloud_files.download_bytes(f"charts/{chart_id}.json")
        if data is None:
            return None
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        details.write_bytes(data)
    return ChartResponse.model_validate_json(details.read_text(encoding="utf-8"))
