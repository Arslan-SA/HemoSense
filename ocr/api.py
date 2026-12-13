"""Optional FastAPI wrapper around the HemoSense OCR service.

FastAPI is *not* a hard dependency of the OCR module.  Import this module
only when the backend is installed and run it with::

    uvicorn ocr.api:create_app --factory

The single endpoint accepts a multipart file upload and always returns
the standardised OCR JSON document.  Invalid uploads return HTTP 400 with
the same JSON shape so the frontend can display a consistent error.
"""

from __future__ import annotations


def create_app():
    """Build the OCR FastAPI application."""

    try:
        from fastapi import FastAPI, File, UploadFile
        from fastapi.responses import JSONResponse
    except ImportError as error:  # pragma: no cover - optional dependency
        raise RuntimeError(
            "FastAPI is required to run the OCR API. "
            "Install it in the backend environment."
        ) from error

    try:
        from .service import process_bytes
    except ImportError:  # pragma: no cover
        from service import process_bytes  # type: ignore

    app = FastAPI(
        title="HemoSense OCR API",
        version="0.1.0",
        description=(
            "Extracts CBC values from uploaded reports. "
            "OCR output is not a medical interpretation."
        ),
    )

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    @app.post("/ocr/extract")
    async def extract_report(file: UploadFile = File(...)):
        data = await file.read()
        result = process_bytes(file.filename or "upload", data)

        invalid_input_codes = {
            "invalid_file",
            "file_not_found",
            "empty_file",
            "file_too_large",
        }

        if (
            result.get("status") == "failed"
            and result.get("warnings")
            and result["warnings"][0].get("code") in invalid_input_codes
        ):
            return JSONResponse(status_code=400, content=result)

        return result

    return app
