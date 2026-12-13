"""Report upload endpoint.

POST /api/upload

Accepts PDF, JPG, JPEG and PNG files, validates type and size, stores them
safely in a temporary directory, and returns metadata. The file is marked as
pending OCR extraction; the separately developed OCR module will populate
structured OCR output (see ``app.schemas.OCRResult``) which the frontend can
then display for user confirmation before screening.

PaddleOCR / extraction logic is intentionally NOT implemented here.
"""

import tempfile
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.schemas import (
    OCRFetchResponse,
    OCRResult,
    OCRSubmissionRequest,
)

router = APIRouter()

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
UPLOAD_DIR = Path(tempfile.gettempdir()) / "hemosense_uploads"

# In-memory store for OCR results keyed by upload_id.
# The OCR module (separate team) writes here via POST /api/upload/{id}/ocr,
# and the frontend reads here via GET /api/upload/{id}/ocr to display values
# for user confirmation before screening.
ocr_results_store: dict[str, dict] = {}


def _ensure_upload_dir() -> Path:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    return UPLOAD_DIR


def _validate_image(content: bytes, extension: str) -> None:
    """Raise if image bytes are corrupted / not a real image."""
    if extension in {".jpg", ".jpeg", ".png"}:
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as tmp:
                tmp.write(content)
                tmp_path = tmp.name
            try:
                with Image.open(tmp_path) as img:
                    img.verify()
            finally:
                Path(tmp_path).unlink(missing_ok=True)
        except UnidentifiedImageError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image is corrupted or not a valid image file.",
            ) from exc
        except Exception as exc:  # pragma: no cover - defensive
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to validate uploaded image file.",
            ) from exc


def _validate_pdf(content: bytes) -> None:
    """Basic sanity check that a PDF begins with the PDF magic header."""
    if not content.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded PDF is corrupted or not a valid PDF file.",
        )


@router.post(
    "/upload",
    tags=["upload"],
    summary="Upload a CBC report for OCR extraction",
)
async def upload_report(file: UploadFile = File(...)):
    """Receive a report file, validate it, and store it temporarily.

    Returns an ``upload_id`` and metadata. OCR status is ``pending`` until the
    OCR module processes the file and the frontend confirms extracted values.
    """
    filename = file.filename or ""
    extension = Path(filename).suffix.lower()

    # 1. File type validation
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file type '{extension or '(none)'}'. "
                f"Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}."
            ),
        )

    # 2. Read content
    content = await file.read()
    size_bytes = len(content)

    # 3. Empty file
    if size_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    # 4. Size limit
    if size_bytes > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=(
                f"File too large ({size_bytes} bytes). Maximum is "
                f"{MAX_FILE_SIZE} bytes."
            ),
        )

    # 5. Corruption / content validation
    if extension == ".pdf":
        _validate_pdf(content)
    else:
        _validate_image(content, extension)

    # 6. Safe temporary storage (non-original filename to avoid path traversal)
    _ensure_upload_dir()
    upload_id = str(uuid.uuid4())
    safe_name = f"{upload_id}{extension}"
    stored_path = UPLOAD_DIR / safe_name
    stored_path.write_bytes(content)

    # Register pending OCR entry in the store
    ocr_results_store[upload_id] = {
        "upload_id": upload_id,
        "ocr_status": "pending",
        "result": None,
        "needs_manual_review": False,
    }

    return {
        "upload_id": upload_id,
        "filename": filename,
        "content_type": file.content_type,
        "size_bytes": size_bytes,
        "stored_at": str(stored_path),
        "ocr_status": "pending",
        "ocr_result": None,
        "message": (
            "File stored successfully. Awaiting OCR extraction by the OCR "
            "module; once extracted, values are shown to the user for "
            "confirmation before screening."
        ),
    }


@router.post(
    "/upload/{upload_id}/ocr",
    tags=["upload"],
    summary="OCR module submits structured extraction results",
)
def submit_ocr_result(upload_id: str, submission: OCRSubmissionRequest):
    """Accept structured OCR output from the (separately developed) OCR
    module. The frontend will later fetch this via GET /api/upload/{id}/ocr
    to display extracted values for user confirmation before screening.

    PaddleOCR / extraction logic is NOT implemented here.
    """
    if upload_id not in ocr_results_store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Upload ID '{upload_id}' not found.",
        )

    ocr_results_store[upload_id] = {
        "upload_id": upload_id,
        "ocr_status": "completed",
        "result": submission.result.model_dump(),
        "needs_manual_review": submission.result.needs_manual_review,
    }

    return {
        "upload_id": upload_id,
        "ocr_status": "completed",
        "message": "OCR results stored. Frontend can fetch them for user confirmation.",
    }


@router.get(
    "/upload/{upload_id}/ocr",
    response_model=OCRFetchResponse,
    tags=["upload"],
    summary="Frontend fetches OCR results for user confirmation",
)
def fetch_ocr_result(upload_id: str):
    """Return stored OCR results for an upload so the frontend can display
    extracted values (with confidence scores, missing-value indicators and
    review warnings) for user confirmation before screening."""
    entry = ocr_results_store.get(upload_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Upload ID '{upload_id}' not found.",
        )

    return OCRFetchResponse(
        upload_id=entry["upload_id"],
        ocr_status=entry["ocr_status"],
        result=OCRResult(**entry["result"]) if entry["result"] else None,
        needs_manual_review=entry["needs_manual_review"],
    )
