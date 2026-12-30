"""Tests that motifs and charts survive local disk wipes via Supabase Storage."""

import cv2
import numpy as np

from app.chart import storage as chart_storage
from app.motif import storage as motif_storage
from app.orders import cloud_files
from app.schemas import ChartResponse, ColourInfo


def fake_bucket(monkeypatch):
    objects = {}

    def upload(path, data, content_type="image/png"):
        objects[path] = bytes(data)
        return True

    def download(path):
        return objects.get(path)

    monkeypatch.setattr(cloud_files, "upload_bytes", upload)
    monkeypatch.setattr(cloud_files, "download_bytes", download)
    return objects


def test_motif_restored_after_local_disk_wipe(tmp_path, monkeypatch):
    bucket = fake_bucket(monkeypatch)
    monkeypatch.setattr(motif_storage, "DATA_DIR", tmp_path / "motifs")

    design_id = motif_storage.new_design_id()
    image = np.full((64, 64, 3), (40, 80, 120), dtype=np.uint8)
    motif_storage.save_motif(design_id, image)
    assert f"motifs/{design_id}.png" in bucket

    # Simulate Render wiping local disk
    motif_storage.motif_path(design_id).unlink()
    assert not motif_storage.motif_path(design_id).exists()

    restored = motif_storage.load_motif(design_id)
    assert restored is not None
    assert restored.shape == (64, 64, 3)


def test_chart_and_images_restored_after_local_disk_wipe(tmp_path, monkeypatch):
    bucket = fake_bucket(monkeypatch)
    monkeypatch.setattr(chart_storage, "DATA_DIR", tmp_path / "charts")

    chart_id = chart_storage.new_chart_id()
    chart = ChartResponse(
        chart_id=chart_id,
        preview_url=chart_storage.image_url(chart_id, "preview"),
        chart_url=chart_storage.image_url(chart_id, "image"),
        width_ft=5.0,
        length_ft=7.0,
        grid_width=480,
        grid_height=672,
        total_knots=322560,
        colours=[ColourInfo(hex="#8b1e24", name="maroon", knots=322560, percent=100.0, wool_kg=13.01)],
        wool_kg_per_sqm=4.0,
        is_estimate=True,
    )
    pic = np.full((32, 32, 3), (20, 40, 200), dtype=np.uint8)
    chart_storage.save_chart(chart, pic, pic)
    assert f"charts/{chart_id}_preview.png" in bucket
    assert f"charts/{chart_id}_image.png" in bucket
    assert f"charts/{chart_id}.json" in bucket

    # Simulate Render wiping local disk
    for f in (tmp_path / "charts").iterdir():
        f.unlink()

    restored_chart = chart_storage.load_chart(chart_id)
    assert restored_chart == chart
    preview_path = chart_storage.image_path(chart_id, "preview")
    assert preview_path is not None and preview_path.exists()
    decoded = cv2.imread(str(preview_path), cv2.IMREAD_COLOR)
    assert decoded is not None and decoded.shape == (32, 32, 3)
