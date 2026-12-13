"""Canonical frontend contract: POST /screening {values, patient},
POST /ocr/extract, GET/PATCH /cases (mirrors frontend/src/lib/api.ts)."""

from app.main import app
from app.routers.upload import get_ocr_processor

VALUES = {
    "haemoglobin": {"value": 9.4, "unit": "g/dL"},
    "rbc": {"value": 4.12, "unit": "million/µL"},
    "pcv": {"value": 30.2, "unit": "%"},
    "mcv": {"value": 68.4, "unit": "fL"},
    "mch": {"value": 22.8, "unit": "pg"},
    "mchc": {"value": 31.1, "unit": "g/dL"},
    "rdw": {"value": 17.4, "unit": "%"},
    "tlc": {"value": 7400, "unit": "/cumm"},
    "platelet_count": {"value": 410000, "unit": "/cumm"},
}
PATIENT = {"age": 29, "sex": "female", "pregnant": False, "smoking": "never", "altitude_m": 120}


def _fake_ocr(filename, data):
    if not data:
        return {
            "status": "failed", "parameters": {}, "missing_parameters": list(VALUES),
            "review_required": True,
            "warnings": [{"code": "empty_file", "message": "empty"}], "issues": [],
            "source": {"file": filename}, "message": "empty",
        }
    return {
        "status": "success",
        "parameters": {
            k: {"value": v["value"], "unit": v["unit"], "confidence": 0.99,
                "source_text": k, "page": 1, "flags": []}
            for k, v in VALUES.items()
        },
        "missing_parameters": [], "review_required": False, "warnings": [], "issues": [],
        "source": {"file": filename, "file_type": "image", "total_pages": 1},
        "message": "ok",
    }


def test_screening_canonical_shape_and_persistence(client):
    r = client.post("/screening", json={"values": VALUES, "patient": PATIENT})
    assert r.status_code == 201, r.text
    body = r.json()
    # ml/src/screening.py bands: Hb 9.4 <12 cutoff, >=8 -> moderate
    assert body["severity"] == "moderate"
    assert body["reference_cutoff_g_dl"] == 12.0
    assert body["haemoglobin_g_dl"] == 9.4
    assert body["demo"] is False
    assert any("Microcytosis" in f for f in body["clinical_flags"])

    cases = client.get("/cases").json()
    assert len(cases) == 1
    case = cases[0]
    assert case["id"] == str(body["id"])
    assert case["patient"] == PATIENT
    assert case["values"] == VALUES
    assert case["reviewStatus"] == "pending"
    assert case["history"][0]["hb"] == 9.4 and case["history"][0]["mcv"] == 68.4

    patched = client.patch(
        f"/cases/{case['id']}", json={"notes": "follow-up", "reviewStatus": "reviewed"}
    ).json()
    assert patched["notes"] == "follow-up" and patched["reviewStatus"] == "reviewed"


def test_screening_not_evaluated_outside_ml_scope(client):
    r = client.post("/screening", json={"values": VALUES, "patient": {**PATIENT, "age": 70}})
    assert r.status_code == 201
    assert r.json()["severity"] == "not_evaluated"
    assert r.json()["reference_cutoff_g_dl"] is None


def test_screening_canonical_validation(client):
    missing = {k: v for k, v in VALUES.items() if k != "mch"}
    assert client.post("/screening", json={"values": missing, "patient": PATIENT}).status_code == 422
    male_pregnant = {**PATIENT, "sex": "male", "pregnant": True}
    assert client.post("/screening", json={"values": VALUES, "patient": male_pregnant}).status_code == 422
    negative = {**VALUES, "haemoglobin": {"value": -1, "unit": "g/dL"}}
    assert client.post("/screening", json={"values": negative, "patient": PATIENT}).status_code == 422


def test_ocr_extract_canonical_and_link(client):
    app.dependency_overrides[get_ocr_processor] = lambda: _fake_ocr
    try:
        r = client.post("/ocr/extract", files={"file": ("report.png", b"bytes", "image/png")})
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "success"
        assert r.json()["parameters"]["haemoglobin"]["value"] == 9.4
        extraction_id = r.json()["id"]

        r = client.post("/ocr/extract", files={"file": ("empty.png", b"", "image/png")})
        assert r.status_code == 400 and r.json()["status"] == "failed"
    finally:
        app.dependency_overrides.pop(get_ocr_processor, None)

    r = client.post("/screening", json={
        "values": VALUES, "patient": PATIENT, "source_type": "ocr_upload",
        "ocr_extraction_id": extraction_id,
    })
    assert r.status_code == 201
    case = client.get(f"/cases/{r.json()['id']}").json()
    assert case["sourceType"] == "ocr_upload"
    assert client.post("/screening", json={
        "values": VALUES, "patient": PATIENT, "ocr_extraction_id": "nope",
    }).status_code == 404


def test_unknown_case_404(client):
    assert client.get("/cases/999999").status_code == 404
    assert client.patch("/cases/999999", json={"notes": "x"}).status_code == 404
