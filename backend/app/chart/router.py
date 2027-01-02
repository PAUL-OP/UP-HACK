"""POST /api/chart: a motif and a size in, a carpet with its knot chart out.

Steps: load the motif -> layout -> knots -> wool -> draw two pictures -> save.
Our own code does all of it. No AI is used here.
"""

import logging
import re

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.chart import storage
from app.chart.draw import draw_chart, draw_preview
from app.chart.knots import make_knots
from app.chart.layout import carpet_size, make_layout
from app.chart.my_wool import router as my_wool_router
from app.chart.pool import WoolPool, make_pool
from app.chart.wool import WOOL_KG_PER_SQM, add_wool
from app.motif.storage import is_valid_design_id, load_motif
from app.orders import store as order_store
from app.schemas import ChartRequest, ChartResponse

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chart"])
router.include_router(my_wool_router)  # /api/market/my/wool and /api/market/wool-groups

# One very large carpet could use up all the memory of a small server.
MAX_KNOTS = 1_500_000


# A plain "def": FastAPI runs it in a thread, so other requests do not wait.
@router.post("/chart", response_model=ChartResponse)
def create_chart(body: ChartRequest) -> ChartResponse:
    motif = load_motif(body.design_id) if is_valid_design_id(body.design_id) else None
    if motif is None:
        raise HTTPException(status_code=404, detail="Design not found. Please upload the photo again.")

    try:
        chart, preview, image = _build(motif, body)
    except ValueError as error:  # our chart code explains what is wrong
        raise HTTPException(status_code=400, detail=str(error))

    try:
        storage.save_chart(chart, preview, image)
    except OSError as error:
        logger.error("chart: could not save (%s)", type(error).__name__)
        raise HTTPException(status_code=500, detail="The chart could not be saved. Please try again.")
    return chart


def _build(motif, body: ChartRequest):
    """Return the chart details and its two pictures."""
    size = (body.width_ft, body.length_ft)
    width, height = carpet_size(*size, body.knots_per_inch)
    if width * height > MAX_KNOTS:
        raise ValueError(
            f"Carpet is too large: {width * height:,} knots. The limit is {MAX_KNOTS:,}. "
            "Please choose a smaller size or fewer knots per inch."
        )

    carpet = make_layout(
        motif,
        *size,
        body.knots_per_inch,
        background_colour=_hex_to_bgr(body.background_colour),
        border=body.border,
    )
    grid, colours = make_knots(carpet, body.max_colours)
    wool = add_wool(colours, *size)

    chart_id = storage.new_chart_id()
    chart = ChartResponse(
        chart_id=chart_id,
        preview_url=storage.image_url(chart_id, "preview"),
        chart_url=storage.image_url(chart_id, "image"),
        width_ft=body.width_ft,
        length_ft=body.length_ft,
        grid_width=width,
        grid_height=height,
        total_knots=grid.size,
        colours=[
            {key: colour[key] for key in ("hex", "name", "knots", "percent", "wool_kg")}
            for colour in wool["colours"]
        ],
        wool_kg_per_sqm=WOOL_KG_PER_SQM,
        is_estimate=wool["is_estimate"],
    )
    return chart, draw_preview(grid, colours), draw_chart(grid, colours)


def _hex_to_bgr(colour):
    """Turn "#RRGGBB" into (blue, green, red), the order OpenCV uses."""
    if colour is None:
        return None
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", colour):
        raise ValueError("background_colour must look like #1F5FBF.")
    red, green, blue = bytes.fromhex(colour[1:])
    return blue, green, red


@router.get("/chart/{chart_id}/preview")
def get_preview(chart_id: str) -> FileResponse:
    return _send(chart_id, "preview")


@router.get("/chart/{chart_id}/image")
def get_chart_image(chart_id: str) -> FileResponse:
    return _send(chart_id, "image")


@router.get("/wool-pool", response_model=WoolPool)
def get_wool_pool() -> WoolPool:
    try:
        orders = order_store.list_orders()
    except order_store.OrderStoreError as error:
        raise HTTPException(status_code=503, detail=str(error))
    return make_pool(orders)


def _send(chart_id: str, kind: str) -> FileResponse:
    path = storage.image_path(chart_id, kind)
    if path is None:
        raise HTTPException(status_code=404, detail="Chart not found")
    return FileResponse(path, media_type="image/png")
