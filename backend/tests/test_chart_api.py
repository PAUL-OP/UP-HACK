"""Tests for the chart API. Run from backend/: python -m pytest tests/test_chart_api.py"""

import json
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.chart import router as chart_router
from app.chart import storage
from app.main import app
from app.motif import storage as motif_storage
from app.schemas import ChartResponse

client = TestClient(app)
OUTPUT = Path(__file__).parent / "output"
SAMPLE = Path(motif_storage.__file__).parent / "saved" / "sample_taj_pietra_dura.png"

CONTRACT_FIELDS = {
    "chart_id", "preview_url", "chart_url", "width_ft", "length_ft",
    "grid_width", "grid_height", "total_knots", "colours",
    "wool_kg_per_sqm", "is_estimate",
}


@pytest.fixture(scope="module", autouse=True)
def temp_folders(tmp_path_factory):
    """Keep test files out of backend/data/."""
    folder = tmp_path_factory.mktemp("data")
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(motif_storage, "DATA_DIR", folder / "motifs")
        patch.setattr(storage, "DATA_DIR", folder / "charts")
        yield


@pytest.fixture(scope="module")
def design_id(temp_folders):
    """Our public-domain Taj Mahal sample motif, stored the way POST /api/motif does it."""
    new_id = motif_storage.new_design_id()
    motif_storage.save_motif(new_id, cv2.imread(str(SAMPLE)))
    return new_id


def ask(design_id, **changes):
    body = {
        "design_id": design_id, "width_ft": 5, "length_ft": 7,
        "knots_per_inch": 8, "max_colours": 8, **changes,
    }
    return client.post("/api/chart", json=body)


@pytest.fixture(scope="module")
def reply(design_id):
    response = ask(design_id)
    assert response.status_code == 200, response.text
    return response.json()


def open_image(url):
    response = client.get(url)
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    return cv2.imdecode(np.frombuffer(response.content, np.uint8), cv2.IMREAD_COLOR)


def test_reply_matches_the_contract(reply):
    assert set(reply) == CONTRACT_FIELDS
    assert (reply["width_ft"], reply["length_ft"]) == (5, 7)
    assert (reply["grid_width"], reply["grid_height"]) == (480, 672)
    assert reply["total_knots"] == 322560
    assert reply["wool_kg_per_sqm"] == 4.0
    assert reply["is_estimate"] is True

    colours = reply["colours"]
    assert 1 <= len(colours) <= 8
    assert all(set(c) == {"hex", "name", "knots", "percent", "wool_kg"} for c in colours)
    assert sum(c["knots"] for c in colours) == 322560
    assert sum(round(c["wool_kg"] * 1000) for c in colours) == 13006


def test_both_image_addresses_open(reply):
    preview = open_image(reply["preview_url"])
    chart = open_image(reply["chart_url"])
    assert preview.shape == (672, 480, 3)
    assert chart.shape == (5377, 3841, 3)
    # The preview really shows the colours and knots in the reply.
    for colour in reply["colours"]:
        bgr = [int(colour["hex"][i : i + 2], 16) for i in (5, 3, 1)]
        assert np.all(preview == bgr, axis=2).sum() == colour["knots"]

    OUTPUT.mkdir(exist_ok=True)
    for url, name in ((reply["preview_url"], "preview"), (reply["chart_url"], "chart")):
        (OUTPUT / f"taj_pietra_dura_{name}.png").write_bytes(client.get(url).content)
    text = json.dumps(reply, indent=2)
    (OUTPUT / "taj_pietra_dura_reply.json").write_text(text, encoding="utf-8")


def test_load_chart_returns_the_same_chart(reply):
    chart = storage.load_chart(reply["chart_id"])
    assert isinstance(chart, ChartResponse)
    assert chart.model_dump() == reply


@pytest.mark.parametrize(
    "chart_id", ["", "unknown", "a" * 32, "../../../app/main", "A" * 32, "a" * 32 + "\n"]
)
def test_load_chart_returns_none_when_unknown(chart_id):
    assert storage.load_chart(chart_id) is None


def test_max_colours_is_used(design_id):
    reply = ask(design_id, width_ft=2, length_ft=3, max_colours=2).json()
    assert len(reply["colours"]) == 2
    assert reply["total_knots"] == 192 * 288


def test_each_request_gets_its_own_chart(design_id):
    small = {"width_ft": 1, "length_ft": 1}
    first, second = ask(design_id, **small).json(), ask(design_id, **small).json()
    assert first["chart_id"] != second["chart_id"]
    assert first["colours"] == second["colours"]


@pytest.mark.parametrize("unknown", ["", "nope", "b" * 32, "../../secret"])
def test_unknown_design_gives_404(unknown):
    response = ask(unknown)
    assert response.status_code == 404
    assert "Design not found" in response.json()["detail"]


@pytest.mark.parametrize(
    "changes, message",
    [
        ({"width_ft": 0}, "width_ft must be greater"),
        ({"length_ft": -7}, "length_ft must be greater"),
        ({"knots_per_inch": 0}, "knots_per_inch must be greater"),
        ({"width_ft": 0.1, "length_ft": 0.1}, "too small"),
        ({"width_ft": 500}, "too large"),
        ({"width_ft": 16, "length_ft": 16}, "The limit is 1,500,000"),
        ({"width_ft": 1, "length_ft": 40}, "too large to draw"),
        ({"max_colours": 0}, "max_colours"),
        ({"max_colours": 33}, "max_colours"),
    ],
)
def test_bad_values_give_400_with_a_reason(design_id, changes, message):
    response = ask(design_id, **changes)
    assert response.status_code == 400
    assert message in response.json()["detail"]


@pytest.mark.parametrize("bad", ["NaN", "Infinity", "1e999"])
def test_numbers_that_are_not_real_sizes_give_400(design_id, bad):
    text = (
        f'{{"design_id": "{design_id}", "width_ft": {bad}, "length_ft": 7,'
        ' "knots_per_inch": 8, "max_colours": 8}'
    )
    response = client.post(
        "/api/chart", content=text, headers={"content-type": "application/json"}
    )
    assert response.status_code == 400
    assert "width_ft" in response.json()["detail"]


@pytest.mark.parametrize("changes", [{"width_ft": "wide"}, {"knots_per_inch": 8.5}])
def test_wrong_types_give_422(design_id, changes):
    assert ask(design_id, **changes).status_code == 422


def test_blank_motif_gives_400():
    blank = motif_storage.new_design_id()
    motif_storage.save_motif(blank, np.full((100, 100, 3), 255, np.uint8))
    response = ask(blank)
    assert response.status_code == 400
    assert "blank" in response.json()["detail"]


def test_failed_save_gives_500_with_a_message(design_id, monkeypatch):
    def full_disk(*args):
        raise OSError("disk full")

    monkeypatch.setattr(chart_router.storage, "save_chart", full_disk)
    response = ask(design_id, width_ft=1, length_ft=1)
    assert response.status_code == 500
    assert "could not be saved" in response.json()["detail"]


@pytest.mark.parametrize("kind", ["preview", "image"])
@pytest.mark.parametrize("chart_id", ["unknown", "c" * 32, "..%2F..%2Fmain"])
def test_unknown_image_gives_404(chart_id, kind):
    assert client.get(f"/api/chart/{chart_id}/{kind}").status_code == 404


# --- Carpet type, background colour and border -------------------------------

CARPET_TYPES = {"floor": (5, 7), "runner": (2.5, 8), "wall_hanging": (2, 3)}
BACKGROUNDS = {  # the same six as frontend/components/chart/DesignOptions.tsx
    "original": None, "cream": "#FAF0DC", "maroon": "#6B1420", "blue": "#143C78",
    "green": "#1E5A3C", "yellow": "#D7A032", "black": "#1E1A1C",
}


def pictures(reply):
    return [client.get(reply[key]).content for key in ("preview_url", "chart_url")]


def without_ids(reply):
    return {k: v for k, v in reply.items() if k not in ("chart_id", "preview_url", "chart_url")}


def test_leaving_the_options_out_changes_nothing(design_id, reply):
    spelled_out = ask(design_id, background_colour=None, border=True).json()
    assert without_ids(spelled_out) == without_ids(reply)
    assert pictures(spelled_out) == pictures(reply)


@pytest.mark.parametrize("border", [True, False])
@pytest.mark.parametrize("background", BACKGROUNDS)
@pytest.mark.parametrize("carpet", CARPET_TYPES)
def test_every_option(design_id, carpet, background, border):
    width, length = CARPET_TYPES[carpet]
    colour = BACKGROUNDS[background]
    response = ask(
        design_id, width_ft=width, length_ft=length, background_colour=colour, border=border
    )
    assert response.status_code == 200, response.text
    reply = response.json()

    grid = (round(width * 96), round(length * 96))
    assert (reply["grid_width"], reply["grid_height"]) == grid
    assert reply["total_knots"] == grid[0] * grid[1]
    assert sum(c["knots"] for c in reply["colours"]) == reply["total_knots"]
    assert len(reply["colours"]) >= 2, "the motif has disappeared"

    preview = open_image(reply["preview_url"])
    if colour:
        assert reply["colours"][0]["hex"].upper() == colour  # the most used colour
        # The corner between tiles is background. This also catches BGR/RGB mix-ups.
        blue, green, red = (int(v) for v in preview[0, 0])
        assert f"#{red:02X}{green:02X}{blue:02X}" == colour

    # The border has a straight line of one colour across the carpet.
    has_line = any((row == row[0]).all() and (row[0] != preview[0, 0]).any() for row in preview)
    assert has_line is border


@pytest.mark.parametrize("bad", ["", "red", "#FFF", "143C78", "#GGGGGG", "#143C7800", "#143C78\n"])
def test_bad_background_gives_400_with_a_reason(design_id, bad):
    response = ask(design_id, background_colour=bad)
    assert response.status_code == 400
    assert "background_colour" in response.json()["detail"]
