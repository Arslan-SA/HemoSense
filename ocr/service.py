"""Backend-facing service layer for the HemoSense OCR module.

This module is the boundary the FastAPI backend should call.  It always
returns the standardised OCR JSON document, including a graceful failure
document for invalid input, and never performs clinical interpretation.

Typical use from the backend::

    from ocr.service import process_bytes

    result = process_bytes(file.filename, await file.read())
    return result

The returned ``parameters`` must be presented to the user for review and
correction before any screening calculation runs.
"""

from __future__ import annotations

import logging
import tempfile
from pathlib import Path

try:  # Imported as a package (recommended).
    from .extractor import (
        DEFAULT_MAX_PDF_PAGES,
        DEFAULT_PDF_ZOOM,
        OCRInputError,
        OCRProcessingError,
        extract_text,
    )
    from .parser import REQUIRED_PARAMETERS, parse_cbc
except ImportError:  # Imported from inside the ocr/ directory.
    from extractor import (  # type: ignore
        DEFAULT_MAX_PDF_PAGES,
        DEFAULT_PDF_ZOOM,
        OCRInputError,
        OCRProcessingError,
        extract_text,
    )
    from parser import REQUIRED_PARAMETERS, parse_cbc  # type: ignore

logger = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 20 * 1024 * 1024

DISCLAIMER = (
    "OCR extraction is not a medical interpretation. "
    "Review and confirm all values before screening."
)


def failure_response(
    file_name: str,
    message: str,
    code: str = "processing_error",
    warnings: list | None = None,
) -> dict:
    """Build the standardised response for a failed extraction."""

    all_warnings = list(warnings or [])
    all_warnings.insert(0, {"code": code, "message": message})

    return {
        "status": "failed",
        "parameters": {},
        "missing_parameters": list(REQUIRED_PARAMETERS),
        "review_required": True,
        "warnings": all_warnings,
        "issues": [],
        "source": {"file": file_name},
        "message": DISCLAIMER,
    }


def process_file(
    file_path: str,
    *,
    engine=None,
    max_pages: int = DEFAULT_MAX_PDF_PAGES,
    pdf_zoom: float = DEFAULT_PDF_ZOOM,
) -> dict:
    """Extract and parse a CBC report from a path on disk."""

    path = Path(file_path)

    try:
        extracted = extract_text(
            str(path),
            engine=engine,
            max_pages=max_pages,
            pdf_zoom=pdf_zoom,
        )
    except FileNotFoundError:
        return failure_response(
            path.name,
            f"File not found: {path.name}",
            code="file_not_found",
        )
    except OCRInputError as error:
        logger.warning("Invalid OCR input %s: %s", path, error)
        return failure_response(
            path.name,
            str(error),
            code="invalid_file",
        )
    except OCRProcessingError as error:
        logger.warning("OCR processing failed for %s: %s", path, error)
        return failure_response(
            path.name,
            str(error),
            code="processing_error",
        )
    except Exception as error:  # pragma: no cover - defensive
        logger.exception("Unexpected OCR failure for %s", path)
        return failure_response(
            path.name,
            f"Unexpected OCR failure: {error}",
            code="unexpected_error",
        )

    try:
        return parse_cbc(extracted)
    except Exception as error:  # pragma: no cover - defensive
        logger.exception("Unexpected parsing failure for %s", path)
        return failure_response(
            path.name,
            f"Unexpected parsing failure: {error}",
            code="parsing_error",
            warnings=extracted.get("warnings"),
        )


def process_bytes(
    filename: str,
    data: bytes,
    *,
    engine=None,
    max_pages: int = DEFAULT_MAX_PDF_PAGES,
    pdf_zoom: float = DEFAULT_PDF_ZOOM,
    max_bytes: int = MAX_UPLOAD_BYTES,
) -> dict:
    """Process an uploaded report held in memory.

    The bytes are written to a temporary file because PaddleOCR and
    PyMuPDF both work with paths.
    """

    safe_name = Path(filename or "upload").name
    suffix = Path(safe_name).suffix.lower()

    if not data:
        return failure_response(
            safe_name,
            "The uploaded file is empty.",
            code="empty_file",
        )

    if len(data) > max_bytes:
        return failure_response(
            safe_name,
            f"The uploaded file exceeds the {max_bytes} byte limit.",
            code="file_too_large",
        )

    temporary_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix,
        ) as handle:
            handle.write(data)
            temporary_path = handle.name

        result = process_file(
            temporary_path,
            engine=engine,
            max_pages=max_pages,
            pdf_zoom=pdf_zoom,
        )
        result.setdefault("source", {})["file"] = safe_name
        return result
    finally:
        if temporary_path:
            Path(temporary_path).unlink(missing_ok=True)
