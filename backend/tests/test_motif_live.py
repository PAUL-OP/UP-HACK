"""Tests for the live path, with Gemini faked. No API key or network needed."""

import asyncio
import json
import time
from types import SimpleNamespace

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.motif import crop, gemini, router as motif_router, storage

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


def fake_gemini(monkeypatch, output_text: str, calls: list | None = None):
    def fake_create(**body):
        if calls is not None:
            calls.append(body)
        return SimpleNamespace(output_text=output_text)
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

def test_live_path_crops_the_motif(monkeypatch):
    fake_gemini(monkeypatch, GOOD_JSON)
    response = post_photo(make_photo())
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "live"
    assert body["motif_name"] == "lotus rosette"
    assert body["confidence"] == 0.92

    saved_motif = storage.load_motif(body["design_id"])
    # 200 x 150 box plus a 5% margin on each side
    assert saved_motif.shape[:2] == (165, 220)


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
