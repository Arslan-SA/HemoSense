"""Tests for the manual CBC screening endpoint."""

import pytest


def test_normal_adult_male(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 30,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 15.0,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is False
    assert data["classification"] == "normal"
    assert data["hgb_cutoff"] == 13.0


def test_mild_anaemia_non_pregnant_woman(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 28,
            "sex": "female",
            "pregnant": False,
            "haemoglobin_g_dl": 11.0,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True   # below 12.0 cutoff
    assert data["classification"] == "mild"  # >= 10.0
    assert data["hgb_cutoff"] == 12.0


def test_mild_anaemia_pregnant_woman(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 28,
            "sex": "female",
            "pregnant": True,
            "haemoglobin_g_dl": 10.5,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True   # below 11.0 pregnancy cutoff
    assert data["classification"] == "mild"
    assert data["hgb_cutoff"] == 11.0


def test_moderate_anaemia(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 40,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 8.5,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True
    assert data["classification"] == "moderate"


def test_severe_anaemia(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 40,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 6.0,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True
    assert data["classification"] == "severe"


def test_child_under_five(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 3,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 10.5,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True   # below 11.0 cutoff
    assert data["classification"] == "mild"
    assert data["hgb_cutoff"] == 11.0


def test_boundary_exact_cutoff_is_normal(client):
    """Hb exactly equal to the cutoff is NOT anaemic (< cutoff defines anaemia)."""
    response = client.post(
        "/api/screening",
        json={
            "age": 30,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 13.0,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is False
    assert data["classification"] == "normal"


def test_validation_age_out_of_range(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 200,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 15.0,
        },
    )
    assert response.status_code == 422


def test_validation_negative_haemoglobin(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 30,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": -1.0,
        },
    )
    assert response.status_code == 422


def test_validation_missing_required_field(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 30,
            "sex": "male",
            "pregnant": False,
        },
    )
    assert response.status_code == 422


def test_response_contains_patient_summary(client):
    response = client.post(
        "/api/screening",
        json={
            "age": 30,
            "sex": "female",
            "pregnant": True,
            "haemoglobin_g_dl": 14.0,
            "rbc_million_per_ul": 4.5,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "patient_summary" in data
    assert "Age 30" in data["patient_summary"]
    assert data["is_anaemic"] is False


# ------------------------------------------------------- ocr confirmed ----


def test_ocr_confirmed_screening_normal(client):
    response = client.post(
        "/api/screening/ocr-confirmed",
        json={
            "upload_id": "test-upload-123",
            "age": 30,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 15.0,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is False
    assert data["classification"] == "normal"
    assert data["hgb_cutoff"] == 13.0
    assert "OCR-confirmed" in data["patient_summary"]


def test_ocr_confirmed_screening_mild_pregnant(client):
    response = client.post(
        "/api/screening/ocr-confirmed",
        json={
            "upload_id": "test-upload-456",
            "age": 28,
            "sex": "female",
            "pregnant": True,
            "haemoglobin_g_dl": 10.5,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["is_anaemic"] is True   # below 11.0 pregnancy cutoff
    assert data["classification"] == "mild"
    assert data["hgb_cutoff"] == 11.0


def test_ocr_confirmed_screening_validation(client):
    response = client.post(
        "/api/screening/ocr-confirmed",
        json={
            "upload_id": "bad",
            "age": 200,
            "sex": "male",
            "pregnant": False,
            "haemoglobin_g_dl": 15.0,
        },
    )
    assert response.status_code == 422


def test_ocr_confirmed_screening_missing_required(client):
    response = client.post(
        "/api/screening/ocr-confirmed",
        json={
            "upload_id": "bad",
            "age": 30,
            "sex": "male",
        },
    )
    assert response.status_code == 422
