# HemoSense Backend

FastAPI backend for AI-assisted anaemia screening from Complete Blood Count (CBC) reports.

## What it provides

- `GET /health` — backend status
- `POST /api/screening` — manual CBC screening using WHO 2024 haemoglobin rules
- `POST /api/upload` — report file upload (PDF, JPG, JPEG, PNG) with validation and safe temp storage, pending OCR extraction
- Canonical frontend contract (no `/api` prefix, matching `frontend/src/lib/api.ts`):
  - `POST /screening` — `{values: {<9 CBC keys>: {value, unit}}, patient: {age, sex, pregnant, smoking, altitude_m}}` → frontend `ScreeningResult`; persisted as Patient + CBCReport + ScreeningResult. Rules delegated to `ml/src/screening.py` (profiles outside its scope → `severity: "not_evaluated"`, null cutoff). Set `VITE_USE_MOCK=false` to use it.
  - `POST /ocr/extract` — multipart `file` → stored OCR document from `ocr.service.process_bytes` (400 invalid, 413 >20 MB, 503 if the OCR stack is not installed)
  - `GET /cases`, `GET /cases/{id}`, `PATCH /cases/{id}` (`{notes, reviewStatus}`) — clinician dashboard queue with per-patient Hb/MCV history

> Known discrepancy: legacy `/api/screening` severity bands in `app/screening.py` (mild ≥10, severe <7) differ from `ml/src/screening.py` (mild ≥11, moderate ≥8, severe <8) which the canonical endpoint uses. Aligning the legacy endpoint is left as a follow-up; its tests encode the old bands.
- Swagger UI at `/docs` and ReDoc at `/redoc`
- CORS configured for the React frontend
- SQLAlchemy models + Alembic migrations for PostgreSQL
- Basic automated tests (pytest)

## Out of scope (handled elsewhere)

- PaddleOCR / OCR extraction — assigned to another team member
- React frontend development
- Independent ML model development

The backend is designed to accept structured OCR output (see `app/schemas.OCRResult`) so the OCR module can plug in later. The frontend displays extracted values for user confirmation before screening.

## Prerequisites

- Python 3.10+
- (Production) PostgreSQL server

## Setup

### 1. Create a virtual environment

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

> `psycopg2-binary` is required to connect to PostgreSQL. If you only want to run the tests (which use SQLite), you can install the rest without it.

### 3. Environment variables

Copy the example file and adjust as needed:

```bash
cp .env.example .env
```

Edit `.env`:

| Variable | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql+psycopg2://hemosense:hemosense@localhost:5432/hemosense` | PostgreSQL connection string |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated frontend origins |
| `SECRET_KEY` | `change-me-in-production` | Change in production |

### 4. Initialise the database

```bash
python -m alembic upgrade head
```

This creates the `patients`, `cbc_reports`, and `screening_results` tables.

### 5. Run the server

```bash
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/docs` for the interactive Swagger documentation.

## Running tests

```bash
cd backend
pytest
```

Tests use an in-memory SQLite database (override of `get_db`), so no PostgreSQL is required.

## API overview

### Manual screening

```http
POST /api/screening
Content-Type: application/json

{
  "age": 30,
  "sex": "female",
  "pregnant": false,
  "haemoglobin_g_dl": 11.0,
  "rbc_million_per_ul": 4.5,
  "pcv_percent": 34.0,
  "mcv_fl": 90.0,
  "mch_pg": 30.0,
  "mchc_g_dl": 33.0,
  "rdw_percent": 13.0,
  "tlc_per_ul": 7000.0,
  "platelets_per_ul": 250000.0
}
```

Haemoglobin classification follows the WHO 2024 guideline cutoffs and is implemented in `app/screening.py` (`screen_haemoglobin`). Thresholds are defined as module-level constants and are not adjusted independently.

### Report upload

```http
POST /api/upload
Content-Type: multipart/form-data

file: <PDF, JPG, JPEG or PNG, max 10 MB>
```

Returns an `upload_id` with `ocr_status: pending`. The OCR module (separate team) will populate structured OCR results; the frontend displays them for user confirmation before screening.

#### OCR module submits results

```http
POST /api/upload/{upload_id}/ocr
Content-Type: application/json

{
  "upload_id": "<uuid from POST /api/upload>",
  "result": {
    "patient": {
      "age": {"value": 30, "confidence": 0.99, "missing": false},
      "sex": {"value": 0, "confidence": 0.98, "missing": false}
    },
    "cbc": {
      "haemoglobin_g_dl": {"value": 14.0, "confidence": 0.95, "missing": false},
      "rbc_million_per_ul": {"value": 4.8, "confidence": 0.90}
    },
    "overall_confidence": 0.95,
    "needs_manual_review": false
  }
}
```

Called by the OCR module (separate team). PaddleOCR is NOT implemented here.

#### Frontend fetches OCR results for confirmation

```http
GET /api/upload/{upload_id}/ocr
```

Returns the stored OCR results so the frontend can display extracted values
(with confidence scores, missing-value indicators and review warnings) for
user confirmation before screening.

#### OCR-confirmed screening

```http
POST /api/screening/ocr-confirmed
Content-Type: application/json

{
  "upload_id": "<uuid>",
  "age": 30,
  "sex": "male",
  "pregnant": false,
  "haemoglobin_g_dl": 14.0,
  ...
}
```

Called by the frontend after the user confirms OCR-extracted values. Reuses
the same WHO 2024 haemoglobin rules as `POST /api/screening`.

### Health

```http
GET /health
```

Returns `{"status": "ok", ...}`.

## Project structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── config.py          # Pydantic settings (.env)
│   ├── database.py        # SQLAlchemy engine, session, Base
│   ├── main.py            # FastAPI app, CORS, routers, /health
│   ├── models.py          # SQLAlchemy models (Patient, CBCReport, ScreeningResult)
│   ├── schemas.py         # Pydantic request/response schemas
│   ├── screening.py       # WHO 2024 screen_haemoglobin() logic
│   └── routers/
│       ├── __init__.py
│       ├── screening.py   # POST /api/screening, POST /api/screening/ocr-confirmed
│       └── upload.py      # POST /api/upload, POST/GET /api/upload/{id}/ocr
├── alembic/               # Alembic migrations
├── alembic.ini
├── tests/
│   ├── conftest.py
│   ├── test_health.py
│   ├── test_screening.py
│   └── test_upload.py
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Medical disclaimer

HemoSense is a research and hackathon prototype for screening support. It is not a medical device and does not diagnose. A qualified healthcare professional must review every result.
