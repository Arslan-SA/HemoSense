"""HemoSense CBC report OCR module.

Public API::

    from ocr import process_file, process_bytes, extract_text, parse_cbc

``process_file`` / ``process_bytes`` return the standardised OCR JSON
document.  They never perform clinical screening: the backend must show
the values to the user for review before calling the screening layer.
"""

from __future__ import annotations

try:
    from .extractor import (
        DEFAULT_MAX_PDF_PAGES,
        DEFAULT_PDF_ZOOM,
        SUPPORTED_FORMATS,
        SUPPORTED_IMAGE_FORMATS,
        OCRInputError,
        OCRProcessingError,
        extract_text,
        run_ocr,
    )
    from .parser import (
        CBC_LABELS,
        REQUIRED_PARAMETERS,
        extract_numbers,
        find_label,
        normalize_text,
        parse_cbc,
    )
    from .service import (
        MAX_UPLOAD_BYTES,
        failure_response,
        process_bytes,
        process_file,
    )
except ImportError:  # pragma: no cover - direct script usage
    from extractor import (  # type: ignore
        DEFAULT_MAX_PDF_PAGES,
        DEFAULT_PDF_ZOOM,
        SUPPORTED_FORMATS,
        SUPPORTED_IMAGE_FORMATS,
        OCRInputError,
        OCRProcessingError,
        extract_text,
        run_ocr,
    )
    from parser import (  # type: ignore
        CBC_LABELS,
        REQUIRED_PARAMETERS,
        extract_numbers,
        find_label,
        normalize_text,
        parse_cbc,
    )
    from service import (  # type: ignore
        MAX_UPLOAD_BYTES,
        failure_response,
        process_bytes,
        process_file,
    )

__all__ = [
    "CBC_LABELS",
    "DEFAULT_MAX_PDF_PAGES",
    "DEFAULT_PDF_ZOOM",
    "MAX_UPLOAD_BYTES",
    "OCRInputError",
    "OCRProcessingError",
    "REQUIRED_PARAMETERS",
    "SUPPORTED_FORMATS",
    "SUPPORTED_IMAGE_FORMATS",
    "extract_numbers",
    "extract_text",
    "failure_response",
    "find_label",
    "normalize_text",
    "parse_cbc",
    "process_bytes",
    "process_file",
    "run_ocr",
]
