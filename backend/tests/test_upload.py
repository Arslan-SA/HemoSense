"""Tests for the report upload endpoint."""

import io

from PIL import Image
import pytest

from app.schemas import OCRField, OCRPatient, OCRCBC, OCRResult


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color="white").save(buf, format="PNG")
    return buf.getvalue()


def _make_ocr_result() -> OCRResult:
    return OCRResult(
        patient=OCRPatient(
            age=OCRField(value=30.0, confidence=0.99, missing=False),
            sex=OCRField(value=0.0, confidence=0.98, missing=False),  # 0=male
        ),
        cbc=OCRCBC(
            haemoglobin_g_dl=OCRField(value=14.0, confidence=0.95, missing=False),
            rbc_million_per_ul=OCRField(value=4.8, confidence=0.90),
            mcv_fl=OCRField(value=90.0, confidence=0.92),
        ),
        overall_confidence=0.95,
        needs_manual_review=False,
    )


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


# -------------------------------------------------------------- OCR -----


def test_fetch_ocr_before_submission(client):
    """Fetching OCR for an upload that hasn't been processed yet returns pending."""
    upload_resp = client.post(
        "/api/upload", files={"file": ("report.png", _make_png_bytes(), "image/png")}
    )
    upload_id = upload_resp.json()["upload_id"]

    response = client.get(f"/api/upload/{upload_id}/ocr")
    assert response.status_code == 200
    data = response.json()
    assert data["upload_id"] == upload_id
    assert data["ocr_status"] == "pending"
    assert data["result"] is None
    assert data["needs_manual_review"] is False


def test_submit_and_fetch_ocr(client):
    """OCR module submits results; frontend fetches them for confirmation."""
    upload_resp = client.post(
        "/api/upload", files={"file": ("report.png", _make_png_bytes(), "image/png")}
    )
    upload_id = upload_resp.json()["upload_id"]

    ocr_result = _make_ocr_result()
    submit_resp = client.post(
        f"/api/upload/{upload_id}/ocr",
        json={"upload_id": upload_id, "result": ocr_result.model_dump()},
    )
    assert submit_resp.status_code == 200
    assert submit_resp.json()["ocr_status"] == "completed"

    fetch_resp = client.get(f"/api/upload/{upload_id}/ocr")
    assert fetch_resp.status_code == 200
    data = fetch_resp.json()
    assert data["upload_id"] == upload_id
    assert data["ocr_status"] == "completed"
    assert data["result"] is not None
    assert data["result"]["patient"]["age"]["value"] == 30.0
    assert data["result"]["patient"]["age"]["confidence"] == 0.99
    assert data["result"]["cbc"]["haemoglobin_g_dl"]["value"] == 14.0
    assert data["needs_manual_review"] is False


def test_submit_ocr_unknown_upload(client):
    """Submitting OCR for a non-existent upload returns 404."""
    ocr_result = _make_ocr_result()
    response = client.post(
        "/api/upload/00000000-0000-0000-0000-000000000000/ocr",
        json={"upload_id": "00000000-0000-0000-0000-000000000000", "result": ocr_result.model_dump()},
    )
    assert response.status_code == 404


def test_fetch_ocr_unknown_upload(client):
    """Fetching OCR for a non-existent upload returns 404."""
    response = client.get("/api/upload/00000000-0000-0000-0000-000000000000/ocr")
    assert response.status_code == 404


def test_ocr_needs_manual_review_flag(client):
    """The needs_manual_review flag is stored and returned correctly."""
    upload_resp = client.post(
        "/api/upload", files={"file": ("report.png", _make_png_bytes(), "image/png")}
    )
    upload_id = upload_resp.json()["upload_id"]

    ocr_result = _make_ocr_result()
    ocr_result.needs_manual_review = True
    client.post(
        f"/api/upload/{upload_id}/ocr",
        json={"upload_id": upload_id, "result": ocr_result.model_dump()},
    )

    fetch_resp = client.get(f"/api/upload/{upload_id}/ocr")
    assert fetch_resp.status_code == 200
    assert fetch_resp.json()["needs_manual_review"] is True
