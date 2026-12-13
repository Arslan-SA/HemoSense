"""Tests for the report upload endpoint."""

import io

from PIL import Image
import pytest


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color="white").save(buf, format="PNG")
    return buf.getvalue()


def test_upload_valid_png(client):
    files = {"file": ("report.png", _make_png_bytes(), "image/png")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "upload_id" in data
    assert data["filename"] == "report.png"
    assert data["ocr_status"] == "pending"
    assert data["ocr_result"] is None
    assert data["size_bytes"] > 0


def test_upload_valid_jpg(client):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color="white").save(buf, format="JPEG")
    files = {"file": ("report.jpg", buf.getvalue(), "image/jpeg")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 200
    assert response.json()["ocr_status"] == "pending"


def test_upload_valid_pdf(client):
    files = {"file": ("report.pdf", b"%PDF-1.4 fake pdf content", "application/pdf")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 200
    assert response.json()["ocr_status"] == "pending"


def test_upload_invalid_extension(client):
    files = {"file": ("report.txt", b"not a report", "text/plain")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 400


def test_upload_empty_file(client):
    files = {"file": ("empty.png", b"", "image/png")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 400


def test_upload_corrupted_image(client):
    files = {"file": ("broken.png", b"this is not a png", "image/png")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 400


def test_upload_oversized_file(client):
    big = b"0" * (11 * 1024 * 1024)  # 11 MB > 10 MB limit
    files = {"file": ("big.png", big, "image/png")}
    response = client.post("/api/upload", files=files)
    assert response.status_code == 413
