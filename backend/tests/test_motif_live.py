"""Tests for the live path, with Gemini faked. No API key or network needed."""

import asyncio
import base64
import json
import time
from types import SimpleNamespace

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.motif import crop, gemini, router as motif_router, saved, storage

client = TestClient(app)


@pytest.fixture(autouse=True)
def setup(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-tests")


def make_photo(width: int = 400, height: int = 300) -> bytes:
    image = np.full((height, width, 3), 255, dtype=np.uint8)
    cv2.rectangle(image, (100, 75), (300, 225), (0, 0, 200), -1)
    ok, encoded = cv2.imencode(".jpg", image)
    return encoded.tobytes()


def post_photo(data: bytes):
    return client.post("/api/motif", files={"image": ("p.jpg", data, "image/jpeg")})


def fake_png(width: int = 256, height: int = 256) -> bytes:
    image = np.full((height, width, 3), (220, 240, 250), dtype=np.uint8)
    cv2.circle(image, (width // 2, height // 2), width // 4, (40, 30, 130), -1)
    return cv2.imencode(".png", image)[1].tobytes()


def fake_gemini(monkeypatch, output_text: str, calls: list | None = None,
                clean_image: bytes | None = None):
    """Fake both Gemini calls: JSON for the find step, an image for the clean step."""
    clean_b64 = base64.b64encode(clean_image or fake_png()).decode("ascii")

    def fake_create(**body):
        if calls is not None:
            calls.append(body)
        if body["model"] == gemini.IMAGE_MODEL:
            return SimpleNamespace(output_text=None,
                                   output_image=SimpleNamespace(data=clean_b64))
        return SimpleNamespace(output_text=output_text, output_image=None)
    monkeypatch.setattr(gemini, "_create_interaction", fake_create)


GOOD_JSON = json.dumps(
    {"motif_name": "lotus rosette", "confidence": 0.92, "box_2d": [250, 250, 750, 750]}
)


# ---------- crop math (our own code) ----------

def test_box_to_pixels_without_margin():
    assert crop.box_to_pixels([250, 250, 750, 750], 400, 300, margin=0) == (100, 75, 300, 225)


def test_box_to_pixels_adds_margin_and_stays_inside():
    x0, y0, x1, y1 = crop.box_to_pixels([0, 0, 1000, 1000], 400, 300)
    assert (x0, y0, x1, y1) == (0, 0, 400, 300)


def test_box_to_pixels_fixes_swapped_and_out_of_range_values():
    assert crop.box_to_pixels([750, 750, 250, 250], 400, 300, margin=0) == (100, 75, 300, 225)
    assert crop.box_to_pixels([-50, -50, 1200, 1200], 400, 300, margin=0) == (0, 0, 400, 300)


def test_crop_rejects_tiny_box():
    image = np.zeros((300, 400, 3), dtype=np.uint8)
    with pytest.raises(crop.CropError):
        crop.crop_motif(image, [500, 500, 501, 501])


# ---------- find_motif with a faked Gemini ----------

def test_find_motif_sends_model_prompt_image_and_schema(monkeypatch):
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    found = gemini.find_motif(b"\xff\xd8\xffdata", "image/jpeg")
    assert found.motif_name == "lotus rosette"
    body = calls[0]
    assert body["model"] == gemini.VISION_MODEL
    assert body["input"][1]["type"] == "image"
    assert body["input"][1]["mime_type"] == "image/jpeg"
    assert body["response_format"]["mime_type"] == "application/json"
    assert body["timeout"] == gemini.FIND_TIMEOUT_S


@pytest.mark.parametrize("bad", [
    "not json",
    json.dumps({"motif_name": "x"}),
    json.dumps({"motif_name": "x", "confidence": 0.9, "box_2d": [1, 2, 3]}),
    json.dumps({"motif_name": "x", "confidence": 0.1, "box_2d": [0, 0, 1000, 1000]}),
])
def test_find_motif_rejects_bad_answers(monkeypatch, bad):
    fake_gemini(monkeypatch, bad)
    with pytest.raises(gemini.MotifAIError):
        gemini.find_motif(b"x", "image/jpeg")


def test_find_motif_wraps_network_errors(monkeypatch):
    def boom(**body):
        raise ConnectionError("network down")
    monkeypatch.setattr(gemini, "_create_interaction", boom)
    with pytest.raises(gemini.MotifAIError):
        gemini.find_motif(b"x", "image/jpeg")


# ---------- the endpoint ----------

def test_live_path_crops_then_cleans_the_motif(monkeypatch):
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls, clean_image=fake_png(300, 280))
    response = post_photo(make_photo())
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "live"
    assert body["motif_name"] == "lotus rosette"
    assert body["confidence"] == 0.92

    # The second call gets our crop: 200 x 150 box plus a 5% margin per side.
    assert [c["model"] for c in calls] == [gemini.VISION_MODEL, gemini.IMAGE_MODEL]
    sent = base64.b64decode(calls[1]["input"][1]["data"])
    sent_crop = cv2.imdecode(np.frombuffer(sent, np.uint8), cv2.IMREAD_COLOR)
    assert sent_crop.shape[:2] == (165, 220)

    # What we save is the clean image from Gemini.
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif.shape[:2] == (280, 300)


def test_clean_motif_rejects_missing_image(monkeypatch):
    monkeypatch.setattr(gemini, "_create_interaction",
                        lambda **b: SimpleNamespace(output_image=None))
    with pytest.raises(gemini.MotifAIError):
        gemini.clean_motif(b"png")


def test_falls_back_to_opencv_crop_when_clean_image_is_unreadable(monkeypatch):
    fake_gemini(monkeypatch, GOOD_JSON, clean_image=b"not an image")
    body = post_photo(make_photo()).json()
    assert body["source"] == "live"
    assert body["motif_name"] == "lotus rosette"
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif is not None and saved_motif.shape[:2] == (165, 220)


def test_falls_back_to_opencv_crop_when_clean_step_is_too_slow(monkeypatch):
    fake_gemini(monkeypatch, GOOD_JSON)
    real_clean = gemini.clean_motif

    def slow_clean(data):
        time.sleep(2)
        return real_clean(data)
    monkeypatch.setattr(gemini, "clean_motif", slow_clean)
    monkeypatch.setattr(motif_router, "CLEAN_LIMIT_S", 0.2)
    body = post_photo(make_photo()).json()
    assert body["source"] == "live"
    assert body["motif_name"] == "lotus rosette"
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif is not None and saved_motif.shape[:2] == (165, 220)


def test_flatten_motif_limits_size_and_colours():
    rng = np.random.default_rng(0)
    noisy = rng.integers(0, 256, (800, 600, 3), dtype=np.uint8)
    out = crop.flatten_motif(noisy, num_colours=6)
    assert max(out.shape[:2]) == crop.MAX_CLEAN_SIDE
    unique_colours = len(np.unique(out.reshape(-1, 3), axis=0))
    assert unique_colours <= 6


def test_falls_back_to_saved_when_gemini_fails(monkeypatch):
    fake_gemini(monkeypatch, "garbage")
    body = post_photo(make_photo()).json()
    assert body["source"] == "saved"


def test_falls_back_to_saved_when_gemini_is_too_slow(monkeypatch):
    def slow(**body):
        time.sleep(2)
        return SimpleNamespace(output_text=GOOD_JSON)
    monkeypatch.setattr(gemini, "_create_interaction", slow)
    monkeypatch.setattr(motif_router, "FIND_LIMIT_S", 0.2)
    body = post_photo(make_photo()).json()
    assert body["source"] == "saved"


SAMPLES = [entry for entry in saved._load_index().values() if "sample_photo" in entry]


def test_there_are_three_sample_photos():
    assert len(SAMPLES) == 3


@pytest.mark.parametrize("entry", SAMPLES, ids=lambda entry: entry["file"])
def test_sample_photos_never_call_gemini(monkeypatch, entry):
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    # The copy that the create page sends must be the same file.
    public = saved.SAVED_DIR.parents[3] / "frontend/public" / entry["sample_photo"]
    for photo in (saved.SAVED_DIR / entry["sample_photo"], public):
        body = post_photo(photo.read_bytes()).json()
        assert (body["source"], body["motif_name"]) == ("saved", entry["motif_name"])
    assert calls == []


def test_tested_photos_that_are_not_samples_still_go_to_gemini_first(monkeypatch):
    photo = make_photo()
    index = {saved.photo_hash(photo): {"motif_name": "old", "confidence": 0.9, "file": "sample_taj_geometry.png"}}
    monkeypatch.setattr(saved, "_load_index", lambda: index)
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    assert post_photo(photo).json()["source"] == "live"
    assert calls


def test_unify_background_makes_outer_border_one_colour():
    image = np.full((200, 200, 3), (200, 220, 240), dtype=np.uint8)
    # Add slightly different border noise and a dark corner
    image[0:10, 0:10] = (40, 40, 40)
    image[190:200, 190:200] = (190, 210, 230)
    # Keep a distinct centre motif
    cv2.circle(image, (100, 100), 40, (20, 20, 150), -1)

    out = crop.unify_background(image)
    h, w = out.shape[:2]
    edges = np.concatenate([
        out[0, :, :], out[h - 1, :, :],
        out[:, 0, :], out[:, w - 1, :],
    ], axis=0)
    assert len(np.unique(edges, axis=0)) == 1
    assert tuple(out[100, 100]) == (20, 20, 150)
