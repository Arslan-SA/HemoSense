# HemoSense OCR module

Extracts CBC values from uploaded reports (PNG, JPG, PDF) and returns a
standardised, reviewable JSON document. It performs **no clinical
interpretation** — anaemia classification belongs to the screening layer.

## Files

| File | Purpose |
|---|---|
| `extractor.py` | PaddleOCR wrapper, image validation, multipage PDF rasterisation |
| `parser.py` | CBC label/value matching, units, confidence, validation, JSON |
| `service.py` | Backend-facing `process_file` / `process_bytes` API |
| `api.py` | Optional FastAPI wrapper (`create_app`) |
| `__init__.py` | Public exports |
| `test_parser.py`, `test_extractor.py`, `test_ocr.py`, `test_service.py` | Unit tests (mock OCR) |
| `test_pipeline.py` | Real PaddleOCR sample smoke test |
| `samples/sample.png` | Sample CBC report |
| `output/parsed_cbc.json` | Example standardised output |

## Dependencies

Already used by the existing module; no new runtime dependencies were added:

- `paddleocr` / `paddlepaddle`
- `pymupdf`
- `pillow` (image validation)
- `fastapi` **optional**, only for `ocr/api.py`

## Python interface

```python
from ocr.service import process_file, process_bytes

result = process_file("/path/to/report.pdf")
result = process_bytes("report.png", raw_bytes, max_bytes=20 * 1024 * 1024)
```

Both always return the standardised document below. Invalid input does
not raise; it returns `status: "failed"` with warnings.

Lower-level helpers:

```python
from ocr import extract_text, parse_cbc

extraction = extract_text("report.pdf")   # OCR lines + boxes + page numbers
document = parse_cbc(extraction)          # standardised output
```

`extract_text` raises `OCRInputError` (subclass of `ValueError`) for bad
input and `OCRProcessingError` for OCR failures. `process_file` /
`process_bytes` convert these into failure documents.

## FastAPI endpoint (optional)

```python
# pip install fastapi uvicorn
# uvicorn ocr.api:create_app --factory
POST /ocr/extract        multipart/form-data, field: file
GET  /health
```

Invalid uploads return HTTP 400 with the same JSON shape. Valid uploads
return HTTP 200 with the OCR document. The backend can also call
`process_bytes` directly from its own route and is free to choose its own
HTTP status policy.

## Input contract

| Item | Rule |
|---|---|
| Accepted formats | `.png`, `.jpg`, `.jpeg`, `.pdf` (case-insensitive) |
| PDF pages | 1–20 (configurable via `max_pages`) |
| PDF types | Digital and scanned; every page is rasterised and OCR'd |
| Password-protected PDFs | Rejected with `invalid_file` |
| Corrupt files | Rejected with `invalid_file` |
| Maximum upload | 20 MB by default (`max_bytes`) |
| Empty upload | Rejected with `empty_file` |

The upload must be the CBC report only. The module does not require
patient metadata; the backend collects age/sex/pregnancy separately.

## Output contract

```json
{
  "status": "success | review_required | failed",
  "parameters": {
    "haemoglobin": {
      "value": 15.0,
      "unit": "g/dL",
      "confidence": 0.98,
      "source_text": "Haemoglobin 15",
      "page": 1,
      "label_text": "Haemoglobin",
      "value_text": "15",
      "bounding_box": [249.0, 219.0, 269.0, 237.0],
      "flags": []
    }
  },
  "missing_parameters": ["rbc"],
  "review_required": true,
  "warnings": [
    {"code": "missing_parameter", "parameter": "rbc",
     "message": "RBC count was not found in the document."}
  ],
  "issues": [],
  "source": {
    "file": "report.pdf",
    "file_type": "pdf",
    "total_pages": 1,
    "total_lines": 115
  },
  "message": "OCR extraction is not a medical interpretation. Review and confirm all values before screening."
}
```

### Parameter keys

`haemoglobin`, `rbc`, `pcv` (HCT), `mcv`, `mch`, `mchc`, `rdw` (RDW-CV),
`tlc` (WBC), `platelet_count`.

### Parameter object

| Field | Meaning |
|---|---|
| `value` | Number read by OCR. Never invented or inferred. |
| `unit` | Unit detected in the report, or `null`. Never assumed. |
| `confidence` | `min(label OCR confidence, value OCR confidence)`; `null` if unavailable. This is OCR/association confidence, **not** clinical validity. |
| `source_text` | OCR text the value came from. |
| `page` | 1-based page number. |
| `label_text` / `value_text` | Raw label and value strings. |
| `bounding_box` | Value box `[x0, y0, x1, y1]` on the rendered page. |
| `flags` | `low_confidence`, `confidence_missing`, `unit_missing`, `unexpected_unit`, `suspicious_value`, `duplicate_label`. |

When two labels for the same parameter carry conflicting values, the
parameter is returned instead as:

```json
"haemoglobin": {
  "status": "ambiguous",
  "candidates": [{"value": 15.0, "...": "..."}, {"value": 9.0, "...": "..."}],
  "unit": null,
  "confidence": null,
  "page": 1
}
```

No value is chosen automatically in that case.

### Status and review

| Status | Meaning |
|---|---|
| `success` | All 9 parameters found with units and no review warnings. |
| `review_required` | Something needs a human check (missing/ambiguous/low-confidence/unit issue). |
| `failed` | No parameters could be read, or the file was rejected. |

`review_required` is `true` for `review_required` and `failed`.
`missing_parameters` lists absent CBC parameters; `warnings` and `issues`
explain why. Warnings carry stable `code` values for the backend.

## Review and edit flow (required)

1. Backend calls `process_bytes` / `process_file`.
2. Backend shows `parameters` (including `confidence`, `flags`,
   `source_text`, `page`) to the user.
3. User confirms or corrects each value and unit.
4. Only confirmed values are passed to the screening pipeline.

The JSON is plain data, so the backend can apply edits directly:

```python
result["parameters"]["haemoglobin"]["value"] = 14.2
result["parameters"]["haemoglobin"]["unit"] = "g/dL"
```

The OCR module never computes severity, thresholds or diagnoses, and never
fills missing values.

## PDF handling

- Pages are rasterised at `pdf_zoom = 2.0` (≈144 DPI) and OCR'd, so scanned
  and digital PDFs share one path and bounding boxes stay in image space.
- Page numbers are preserved on every line.
- Corrupt render/OCR per page is reported in `warnings`; total failure
  raises `OCRProcessingError`.
- The 20-page limit protects the API from oversized uploads.

## Tests

From `ocr/`:

```bash
python -m unittest discover -v                 # all tests (real OCR sample ~22 s)
python -m unittest test_parser -v             # fast, no OCR
python -m unittest test_extractor test_service test_ocr -v
RUN_REAL_OCR=1 python -m unittest test_ocr -v  # optional real-OCR smoke
```

Tests use injected fake OCR engines, so most of the suite does not load
PaddleOCR. `test_pipeline.py` runs the real engine on `samples/sample.png`.
Generated PDFs cover multipage, blank, encrypted and corrupt cases.

## Known limitations

- English reports only (PaddleOCR `lang="en"`).
- Units are attached only when found near the value/label/unit column;
  otherwise `unit` is `null` and flagged.
- Some reports split a unit across two OCR boxes (e.g. `Mil-` + `lion/cu`),
  which is reported as a missing unit rather than guessed.
- No handwriting-specific tuning.
- Not a medical device; every value requires human confirmation.
