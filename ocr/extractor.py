"""Text extraction for HemoSense CBC reports.

Public entry point:
    extract_text(file_path, ...) -> dict

Supported inputs
----------------
* PNG / JPG / JPEG images.
* PDF documents (single or multipage, digital or scanned).

PDF handling
------------
Every PDF page is rasterised with PyMuPDF and then passed through
PaddleOCR.  This gives scanned and digital PDFs one identical code path,
keeps bounding boxes in image coordinates and avoids inventing OCR
confidences for text layers (PyMuPDF does not report one).

The OCR engine is created lazily so importing this module (and running
the parser tests) does not load PaddlePaddle models.
"""

from __future__ import annotations

import json
import logging
import tempfile
from pathlib import Path
from typing import Any

try:  # PyMuPDF >= 1.24 exposes the non-deprecated name.
    import pymupdf as fitz
except ImportError:  # pragma: no cover - older PyMuPDF fallback
    import fitz  # type: ignore

logger = logging.getLogger(__name__)

SUPPORTED_IMAGE_FORMATS = {".png", ".jpg", ".jpeg"}
SUPPORTED_FORMATS = SUPPORTED_IMAGE_FORMATS | {".pdf"}

DEFAULT_MAX_PDF_PAGES = 20
DEFAULT_PDF_ZOOM = 2.0


class OCRInputError(ValueError):
    """The uploaded file cannot be used for OCR.

    Subclasses :class:`ValueError` so existing callers that catch
    ``ValueError`` keep working.
    """


class OCRProcessingError(RuntimeError):
    """OCR ran but the document could not be processed."""


_ocr_engine = None


def get_ocr_engine():
    """Return the shared PaddleOCR engine, creating it on first use."""

    global _ocr_engine

    if _ocr_engine is None:
        logger.info("Initialising PaddleOCR engine")
        from paddleocr import PaddleOCR

        _ocr_engine = PaddleOCR(
            use_textline_orientation=True,
            lang="en",
        )

    return _ocr_engine


def _normalise_box(box: Any):
    """Return ``[x0, y0, x1, y1]`` for a rectangle or polygon box."""

    if box is None:
        return None

    if hasattr(box, "tolist"):
        box = box.tolist()

    if not isinstance(box, (list, tuple)) or len(box) != 4:
        return None

    try:
        # Polygon form: [[x, y], [x, y], [x, y], [x, y]]
        if all(
            isinstance(point, (list, tuple)) and len(point) >= 2
            for point in box
        ):
            xs = [float(point[0]) for point in box]
            ys = [float(point[1]) for point in box]
            return [min(xs), min(ys), max(xs), max(ys)]

        # Rectangle form: [x0, y0, x1, y1]
        return [float(value) for value in box]
    except (TypeError, ValueError):
        return None


def _page_payload(page_result: Any) -> dict:
    """Normalise the different PaddleOCR result shapes into one dict."""

    data = getattr(page_result, "json", page_result)

    if callable(data):
        data = data()

    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            return {}

    if isinstance(data, dict) and "res" in data:
        data = data["res"]

    return data if isinstance(data, dict) else {}


def run_ocr(image_path: str, page_number: int, engine: Any = None) -> list:
    """Run PaddleOCR on one image and preserve coordinates.

    ``engine`` is injectable so tests can supply a mock and avoid running
    PaddleOCR for every test.
    """

    engine = engine or get_ocr_engine()

    try:
        results = engine.predict(input=str(image_path))
    except Exception as error:  # pragma: no cover - depends on PaddleOCR
        logger.exception("OCR failed for page %s", page_number)
        raise OCRProcessingError(
            f"OCR failed for page {page_number}: {error}"
        ) from error

    extracted_lines = []

    for page_result in results or []:
        data = _page_payload(page_result)

        texts = data.get("rec_texts") or []
        scores = data.get("rec_scores") or []
        boxes = data.get("rec_boxes") or []

        for index, text in enumerate(texts):
            text = str(text).strip()

            if not text:
                continue

            score = scores[index] if index < len(scores) else None
            box = (
                _normalise_box(boxes[index])
                if index < len(boxes)
                else None
            )

            extracted_lines.append({
                "page": page_number,
                "text": text,
                "confidence": (
                    float(score) if score is not None else None
                ),
                "bounding_box": box,
            })

    return extracted_lines


def _validate_image(path: Path) -> None:
    """Verify an image can be decoded before handing it to PaddleOCR."""

    try:
        from PIL import Image, UnidentifiedImageError
    except ImportError:  # pragma: no cover - Pillow ships with PaddleOCR
        return

    try:
        with Image.open(path) as image:
            image.verify()
    except (UnidentifiedImageError, OSError, ValueError) as error:
        raise OCRInputError(
            f"Corrupted or unreadable image file: {path.name}"
        ) from error


def _extract_pdf(
    path: Path,
    engine: Any,
    max_pages: int,
    pdf_zoom: float,
    warnings: list,
) -> tuple[int, list]:
    """Rasterise and OCR every page of a PDF."""

    try:
        pdf = fitz.open(str(path))
    except Exception as error:
        raise OCRInputError(
            f"Corrupted or invalid PDF: {path.name}"
        ) from error

    try:
        if getattr(pdf, "needs_pass", False):
            raise OCRInputError(
                "Password-protected PDFs are not supported."
            )

        total_pages = pdf.page_count

        if total_pages == 0:
            raise OCRInputError("PDF contains no pages.")

        if total_pages > max_pages:
            raise OCRInputError(
                f"PDF exceeds the {max_pages}-page processing limit."
            )

        matrix = fitz.Matrix(pdf_zoom, pdf_zoom)
        extracted_lines = []
        processed_pages = 0

        engine = engine or get_ocr_engine()

        with tempfile.TemporaryDirectory() as temp_dir:
            for page_index, page in enumerate(pdf):
                page_number = page_index + 1

                try:
                    pixmap = page.get_pixmap(
                        matrix=matrix,
                        alpha=False,
                    )
                    image_path = (
                        Path(temp_dir) / f"page_{page_number}.png"
                    )
                    pixmap.save(str(image_path))
                except Exception as error:  # pragma: no cover
                    logger.warning(
                        "Could not render page %s of %s: %s",
                        page_number,
                        path.name,
                        error,
                    )
                    warnings.append({
                        "code": "page_render_failed",
                        "page": page_number,
                        "message": (
                            f"Page {page_number} could not be rendered."
                        ),
                    })
                    continue

                try:
                    page_lines = run_ocr(
                        str(image_path),
                        page_number,
                        engine=engine,
                    )
                except OCRProcessingError as error:  # pragma: no cover
                    logger.warning(
                        "OCR failed for page %s of %s: %s",
                        page_number,
                        path.name,
                        error,
                    )
                    warnings.append({
                        "code": "page_ocr_failed",
                        "page": page_number,
                        "message": (
                            f"OCR failed for page {page_number}."
                        ),
                    })
                    continue

                processed_pages += 1
                extracted_lines.extend(page_lines)

                if not page_lines:
                    warnings.append({
                        "code": "page_no_text_detected",
                        "page": page_number,
                        "message": (
                            f"No text was detected on page {page_number}."
                        ),
                    })

        if processed_pages == 0:
            raise OCRProcessingError(
                "None of the PDF pages could be processed."
            )

        return total_pages, extracted_lines

    finally:
        pdf.close()


def extract_text(
    file_path: str,
    *,
    engine: Any = None,
    max_pages: int = DEFAULT_MAX_PDF_PAGES,
    pdf_zoom: float = DEFAULT_PDF_ZOOM,
) -> dict:
    """Extract text lines, confidences and boxes from an image or PDF.

    Parameters
    ----------
    file_path:
        Path to a ``.png``, ``.jpg``, ``.jpeg`` or ``.pdf`` file.
    engine:
        Optional OCR engine. Defaults to the shared PaddleOCR engine.
    max_pages:
        Maximum number of PDF pages accepted.
    pdf_zoom:
        Rasterisation zoom (2.0 ≈ 144 DPI).
    """

    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")

    if not path.is_file():
        raise OCRInputError(f"Not a file: {file_path}")

    extension = path.suffix.lower()

    if extension not in SUPPORTED_FORMATS:
        supported = ", ".join(sorted(SUPPORTED_FORMATS))
        raise OCRInputError(
            f"Unsupported file format: {extension or '(none)'}. "
            f"Supported formats: {supported}."
        )

    warnings: list = []
    extracted_lines: list = []
    total_pages = 1

    if extension in SUPPORTED_IMAGE_FORMATS:
        _validate_image(path)
        engine = engine or get_ocr_engine()
        total_pages = 1
        extracted_lines = run_ocr(str(path), 1, engine=engine)

        if not extracted_lines:
            warnings.append({
                "code": "no_text_detected",
                "page": 1,
                "message": "No text was detected in the image.",
            })
    else:
        total_pages, extracted_lines = _extract_pdf(
            path,
            engine=engine,
            max_pages=max_pages,
            pdf_zoom=pdf_zoom,
            warnings=warnings,
        )

    result = {
        "file": path.name,
        "file_type": extension.replace(".", ""),
        "total_pages": total_pages,
        "total_lines": len(extracted_lines),
        "extracted_lines": extracted_lines,
        "warnings": warnings,
    }

    logger.info(
        "Extracted %s lines from %s (%s page(s))",
        len(extracted_lines),
        path.name,
        total_pages,
    )

    return result


if __name__ == "__main__":
    sample_path = "samples/sample.png"

    result = extract_text(sample_path)

    print(json.dumps(result, indent=4))
