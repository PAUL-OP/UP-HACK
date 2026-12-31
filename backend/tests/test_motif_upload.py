import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.motif import storage
from app.orders import cloud_files

client = TestClient(app)


@pytest.fixture(autouse=True)
def temp_storage(tmp_path, monkeypatch):
    """Write motif images to a temp folder, not backend/data or Supabase."""
    from app.config import settings
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    monkeypatch.setattr(settings, "gemini_api_key", "")
    monkeypatch.setattr(cloud_files, "upload_bytes", lambda *a, **kw: False)
    monkeypatch.setattr(cloud_files, "download_bytes", lambda *a, **kw: None)


def make_photo(ext: str = ".jpg", size: int = 200) -> bytes:
    image = np.full((size, size, 3), 255, dtype=np.uint8)
    cv2.circle(image, (size // 2, size // 2), size // 4, (0, 0, 200), -1)
    ok, encoded = cv2.imencode(ext, image)
    assert ok
    return encoded.tobytes()


def post_photo(data: bytes, filename: str = "photo.jpg", mime: str = "image/jpeg",
               box: str | None = None):
    form = {"box": box} if box is not None else {}
    return client.post("/api/motif", files={"image": (filename, data, mime)}, data=form)


# ---------- upload checks ----------

def test_rejects_non_image_file():
    response = post_photo(b"hello, this is text", "notes.txt", "text/plain")
    assert response.status_code == 400
    assert "JPG or PNG" in response.json()["detail"]


def test_rejects_file_renamed_to_jpg():
    response = post_photo(b"GIF89a fake gif data", "fake.jpg", "image/jpeg")
    assert response.status_code == 400


def test_rejects_too_large_file():
    big = b"\xff\xd8\xff" + b"0" * (8 * 1024 * 1024 + 10)
    response = post_photo(big)
    assert response.status_code == 400
    assert "8 MB" in response.json()["detail"]


def test_rejects_broken_jpeg():
    response = post_photo(b"\xff\xd8\xff" + b"not really a jpeg")
    assert response.status_code == 400


def test_rejects_tiny_image():
    response = post_photo(make_photo(size=20))
    assert response.status_code == 400


# ---------- user box validation ----------

@pytest.mark.parametrize("bad_box", [
    "",
    "100,200,300",
    "100,200,300,400,500",
    "10.5,20,300,400",
    "-1,20,300,400",
    "0,0,1001,500",
    "500,100,500,400",
    "600,100,400,400",
    "100,600,400,400",
    "abc,def,ghi,jkl",
])
def test_rejects_invalid_box(bad_box):
    response = post_photo(make_photo(size=400), box=bad_box)
    assert response.status_code == 400


def test_rejects_box_resulting_in_tiny_crop():
    response = post_photo(make_photo(size=200), box="100,100,110,110")
    assert response.status_code == 400


def test_valid_user_box_crops_exact_rect_without_margin():
    photo = make_photo(ext=".png", size=400)
    response = post_photo(photo, "photo.png", "image/png", box="250,250,750,750")
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "photo"
    assert body["motif_name"] == "Your design"
    assert body["confidence"] == 0.0
    assert body["box_2d"] == [250, 250, 750, 750]
    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif is not None and saved_motif.shape[:2] == (200, 200)


# ---------- fallback when no API key (uses user's photo, never generic flower) ----------

@pytest.mark.parametrize("ext,mime", [(".jpg", "image/jpeg"), (".png", "image/png")])
def test_returns_middle_80_of_photo_without_key(ext, mime, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "gemini_api_key", "")

    response = post_photo(make_photo(ext, size=400), "photo" + ext, mime)
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "photo"
    assert body["motif_name"] == "Your design"
    assert body["confidence"] == 0.0
    assert body["box_2d"] == [100, 100, 900, 900]
    assert set(body) == {"design_id", "motif_name", "motif_url", "confidence", "source", "box_2d"}

    saved_motif = storage.load_motif(body["design_id"])
    assert saved_motif is not None and saved_motif.shape[:2] == (320, 320)

    image = client.get(body["motif_url"])
    assert image.status_code == 200
    assert image.headers["content-type"] == "image/png"


def test_unknown_motif_image_is_404():
    assert client.get("/api/motif/" + "0" * 32 + "/image").status_code == 404
    assert client.get("/api/motif/not-an-id/image").status_code == 404


def test_load_motif_for_chart_code():
    response = post_photo(make_photo())
    design_id = response.json()["design_id"]
    image = storage.load_motif(design_id)
    assert image is not None and image.ndim == 3


def test_saved_index_entries_exist_and_load():
    from app.motif import saved
    index = saved._load_index()
    # Only the three public-domain Taj Mahal samples, and no other picture in the folder.
    assert len(index) == 3
    assert {path.name for path in saved.SAVED_DIR.glob("*.png")} == {e["file"] for e in index.values()}
    for entry in index.values():
        assert entry["license"].startswith("Public domain")
        path = saved.SAVED_DIR / entry["file"]
        assert path.exists(), f"missing saved motif file: {path}"
        image = cv2.imread(str(path), cv2.IMREAD_COLOR)
        assert image is not None and image.ndim == 3
        h, w = image.shape[:2]
        edges = np.concatenate([
            image[0, :, :], image[h - 1, :, :],
            image[:, 0, :], image[:, w - 1, :],
        ], axis=0)
        assert len(np.unique(edges, axis=0)) == 1, f"{entry['file']} border is not one plain colour"
