"""Tests for the live path, with Gemini faked. No API key or network needed."""

import base64
import json
import threading
import time
from types import SimpleNamespace

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.motif import crop, gemini, router as motif_router, saved, storage
from app.orders import cloud_files

client = TestClient(app)


@pytest.fixture(autouse=True)
def setup(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    monkeypatch.setattr(settings, "gemini_api_key", "fake-key-for-tests")
    monkeypatch.setattr(gemini, "ENABLE_AI_CLEAN", False)
    monkeypatch.setattr(cloud_files, "upload_bytes", lambda *a, **kw: False)
    monkeypatch.setattr(cloud_files, "download_bytes", lambda *a, **kw: None)


def make_photo(width: int = 400, height: int = 300) -> bytes:
    image = np.full((height, width, 3), 255, dtype=np.uint8)
    cv2.rectangle(image, (100, 75), (300, 225), (0, 0, 200), -1)
    ok, encoded = cv2.imencode(".jpg", image)
    return encoded.tobytes()


def post_photo(data: bytes, box: str | None = None):
    form = {"box": box} if box is not None else {}
    return client.post("/api/motif", files={"image": ("p.jpg", data, "image/jpeg")}, data=form)


def fake_png(width: int = 256, height: int = 256) -> bytes:
    image = np.full((height, width, 3), (220, 240, 250), dtype=np.uint8)
    cv2.circle(image, (width // 2, height // 2), width // 4, (40, 30, 130), -1)
    return cv2.imencode(".png", image)[1].tobytes()


def fake_gemini(monkeypatch, output_text: str, calls: list | None = None,
                clean_image: bytes | None = None):
    """Fake Gemini calls: JSON for vision models, image for the image model."""
    clean_b64 = base64.b64encode(clean_image or fake_png()).decode("ascii")
    lock = threading.Lock()

    def fake_create(**body):
        if calls is not None:
            with lock:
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


# ---------- resize + parallel race ----------

def test_resize_for_gemini_caps_longest_side_at_1024():
    big = make_photo(width=2000, height=1500)
    small, mime = gemini.resize_for_gemini(big, "image/jpeg", max_side=1024)
    decoded = cv2.imdecode(np.frombuffer(small, np.uint8), cv2.IMREAD_COLOR)
    assert mime == "image/jpeg"
    assert max(decoded.shape[:2]) == 1024


def test_find_motif_races_two_models_and_returns_first_valid(monkeypatch):
    seen_models = []
    lock = threading.Lock()

    def race_create(**body):
        with lock:
            seen_models.append(body["model"])
        if body["model"] == gemini.VISION_MODEL:
            time.sleep(1.5)
            return SimpleNamespace(output_text=json.dumps(
                {"motif_name": "slow model", "confidence": 0.8, "box_2d": [100, 100, 900, 900]}
            ))
        return SimpleNamespace(output_text=json.dumps(
            {"motif_name": "fast model", "confidence": 0.95, "box_2d": [200, 200, 800, 800]}
        ))

    monkeypatch.setattr(gemini, "_create_interaction", race_create)
    t0 = time.monotonic()
    found = gemini.find_motif(b"\xff\xd8\xffdata", "image/jpeg", timeout=5)
    elapsed = time.monotonic() - t0
    assert found.motif_name == "fast model"
    assert set(seen_models) == {gemini.VISION_MODEL, gemini.FAST_VISION_MODEL}
    assert elapsed < 1.2


def test_find_motif_falls_back_to_second_model_if_first_errors(monkeypatch):
    def one_fails(**body):
        if body["model"] == gemini.FAST_VISION_MODEL:
            raise ConnectionError("boom")
        return SimpleNamespace(output_text=GOOD_JSON)

    monkeypatch.setattr(gemini, "_create_interaction", one_fails)
    found = gemini.find_motif(b"x", "image/jpeg", timeout=5)
    assert found.motif_name == "lotus rosette"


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

def test_live_path_skips_ai_clean_by_default_and_returns_box(monkeypatch):
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    response = post_photo(make_photo())
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "live"
    assert body["motif_name"] == "lotus rosette"
    assert body["confidence"] == 0.92
    assert body["box_2d"] == [250, 250, 750, 750]
    assert gemini.IMAGE_MODEL not in [c["model"] for c in calls]


def test_live_path_runs_ai_clean_when_enabled(monkeypatch):
    monkeypatch.setattr(gemini, "ENABLE_AI_CLEAN", True)
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls, clean_image=fake_png(300, 280))
    response = post_photo(make_photo())
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "live"
    assert body["box_2d"] == [250, 250, 750, 750]
    assert gemini.IMAGE_MODEL in [c["model"] for c in calls]
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif.shape[:2] == (280, 300)


def test_clean_motif_rejects_missing_image(monkeypatch):
    monkeypatch.setattr(gemini, "_create_interaction",
                        lambda **b: SimpleNamespace(output_image=None))
    with pytest.raises(gemini.MotifAIError):
        gemini.clean_motif(b"png")


def test_falls_back_to_middle_80_when_gemini_fails(monkeypatch):
    fake_gemini(monkeypatch, "garbage")
    body = post_photo(make_photo(width=400, height=300)).json()
    assert body["source"] == "photo"
    assert body["motif_name"] == "Your design"
    assert body["confidence"] == 0.0
    assert body["box_2d"] == [100, 100, 900, 900]
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif is not None and saved_motif.shape[:2] == (240, 320)


def test_falls_back_to_middle_80_when_gemini_is_too_slow(monkeypatch):
    def slow(**body):
        time.sleep(2)
        return SimpleNamespace(output_text=GOOD_JSON)
    monkeypatch.setattr(gemini, "_create_interaction", slow)
    monkeypatch.setattr(motif_router, "FIND_LIMIT_S", 0.2)
    body = post_photo(make_photo(width=400, height=300)).json()
    assert body["source"] == "photo"
    assert body["motif_name"] == "Your design"
    assert body["box_2d"] == [100, 100, 900, 900]


def test_flatten_motif_limits_size_and_colours():
    rng = np.random.default_rng(0)
    noisy = rng.integers(0, 256, (800, 600, 3), dtype=np.uint8)
    out = crop.flatten_motif(noisy, num_colours=6, keep_full_rect=True)
    assert max(out.shape[:2]) == crop.MAX_CLEAN_SIDE
    unique_colours = len(np.unique(out.reshape(-1, 3), axis=0))
    assert unique_colours <= 6


def test_grabcut_keeps_full_rect_when_all_over_pattern(monkeypatch):
    monkeypatch.setattr(crop, "_grabcut_mask", lambda img: None)
    pattern = np.full((120, 120, 3), (40, 120, 200), dtype=np.uint8)
    cv2.rectangle(pattern, (0, 0), (60, 60), (10, 20, 180), -1)
    out = crop.flatten_motif(pattern, num_colours=4, keep_full_rect=False)
    assert out.shape == pattern.shape
    assert len(np.unique(out.reshape(-1, 3), axis=0)) >= 2


def test_unify_background_has_no_oval_mask():
    image = np.full((200, 200, 3), (200, 220, 240), dtype=np.uint8)
    # A distinct dark corner patch should NOT be erased by an oval mask
    image[0:20, 0:20] = (30, 30, 120)
    # Slightly noisy matching border pixel should unify to exact bg
    image[190:200, 190:200] = (195, 215, 235)
    cv2.circle(image, (100, 100), 40, (20, 20, 150), -1)

    out = crop.unify_background(image)
    assert tuple(out[195, 195]) == (200, 220, 240)
    assert tuple(out[5, 5]) == (30, 30, 120)
    assert tuple(out[100, 100]) == (20, 20, 150)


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
        assert (body["source"], body["motif_name"], body["box_2d"]) == (
            "saved", entry["motif_name"], None
        )
    assert calls == []


def test_sample_photo_with_user_box_skips_saved_and_crops_exact(monkeypatch):
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    entry = SAMPLES[0]
    raw = (saved.SAVED_DIR / entry["sample_photo"]).read_bytes()
    decoded = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    h, w = decoded.shape[:2]
    body = post_photo(raw, box="200,200,600,800").json()
    assert calls == []
    assert body["source"] == "photo"
    assert body["motif_name"] == "Your design"
    assert body["confidence"] == 0.0
    assert body["box_2d"] == [200, 200, 600, 800]
    cropped = storage.load_motif(body["design_id"])
    expected_w = round(w * 0.6)
    expected_h = round(h * 0.4)
    scale = min(1.0, crop.MAX_CLEAN_SIDE / max(expected_w, expected_h))
    assert abs(cropped.shape[1] - round(expected_w * scale)) <= 2
    assert abs(cropped.shape[0] - round(expected_h * scale)) <= 2


def test_tested_photos_that_are_not_samples_still_go_to_gemini_first(monkeypatch):
    photo = make_photo()
    index = {saved.photo_hash(photo): {"motif_name": "old", "confidence": 0.9, "file": "sample_taj_geometry.png"}}
    monkeypatch.setattr(saved, "_load_index", lambda: index)
    calls = []
    fake_gemini(monkeypatch, GOOD_JSON, calls)
    assert post_photo(photo).json()["source"] == "live"
    assert calls


def test_find_motif_retries_once_on_transient_503(monkeypatch):
    class InternalServerError(Exception):
        pass

    attempts = {gemini.FAST_VISION_MODEL: 0}
    lock = threading.Lock()

    def flaky(**body):
        model = body["model"]
        if model == gemini.VISION_MODEL:
            time.sleep(2.0)
            return SimpleNamespace(output_text=GOOD_JSON)
        with lock:
            attempts[model] += 1
            count = attempts[model]
        if count == 1:
            raise InternalServerError("503 temporary")
        return SimpleNamespace(output_text=GOOD_JSON)

    monkeypatch.setattr(gemini, "_create_interaction", flaky)
    found = gemini.find_motif(b"x", "image/jpeg", timeout=10)
    assert found.motif_name == "lotus rosette"
    assert attempts[gemini.FAST_VISION_MODEL] == 2
