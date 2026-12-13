"""Manual CBC screening endpoint.

POST /api/screening

Accepts manual CBC values and patient details, validates them, classifies
anaemia using the WHO 2024 haemoglobin rules (via screen_haemoglobin), and
returns a structured screening report. The same endpoint is used for OCR-
confirmed values once the frontend has presented extracted values to the user
for confirmation.
"""

from app.database import DbSession
from app.schemas import (
    OCRConfirmedScreeningRequest,
    ScreeningRequest,
    ScreeningResponse,
)
from app.screening import screen_haemoglobin, classification_label

from fastapi import APIRouter

router = APIRouter()


@router.post(
    "/screening",
    response_model=ScreeningResponse,
    tags=["screening"],
    summary="Manual CBC screening",
)
def manual_screening(request: ScreeningRequest, db: DbSession):  # noqa: ARG001
    """Screen a CBC report using WHO 2024 haemoglobin rules.

    The database session is injected for future persistence (report storage)
    but screening itself is a pure rule-based calculation and does not depend
    on an ML model.
    """
    result = screen_haemoglobin(
        haemoglobin_g_dl=request.haemoglobin_g_dl,
        age=request.age,
        sex=request.sex,
        pregnant=request.pregnant,
    )

    return ScreeningResponse(
        is_anaemic=result.is_anaemic,
        classification=result.classification,
        classification_label=classification_label(result.classification),
        hgb_cutoff=result.hgb_cutoff,
        haemoglobin_g_dl=result.haemoglobin_g_dl,
        patient_summary=(
            f"Age {request.age}, sex {request.sex}, "
            f"pregnant={request.pregnant}. "
            f"Hb {request.haemoglobin_g_dl} g/dL vs cutoff "
            f"{result.hgb_cutoff} g/dL -> {classification_label(result.classification)}."
        ),
    )


@router.post(
    "/screening/ocr-confirmed",
    response_model=ScreeningResponse,
    tags=["screening"],
    summary="Screen using OCR-confirmed CBC values",
)
def ocr_confirmed_screening(request: OCRConfirmedScreeningRequest):  # noqa: ARG001
    """Screen CBC values that were extracted by OCR and confirmed by the user.

    Reuses the same WHO 2024 haemoglobin rules (screen_haemoglobin) as the
    manual screening endpoint. The upload_id is recorded for traceability but
    screening itself is a pure rule-based calculation.
    """
    result = screen_haemoglobin(
        haemoglobin_g_dl=request.haemoglobin_g_dl,
        age=request.age,
        sex=request.sex,
        pregnant=request.pregnant,
    )

    return ScreeningResponse(
        is_anaemic=result.is_anaemic,
        classification=result.classification,
        classification_label=classification_label(result.classification),
        hgb_cutoff=result.hgb_cutoff,
        haemoglobin_g_dl=result.haemoglobin_g_dl,
        patient_summary=(
            f"OCR-confirmed (upload {request.upload_id}). "
            f"Age {request.age}, sex {request.sex}, "
            f"pregnant={request.pregnant}. "
            f"Hb {request.haemoglobin_g_dl} g/dL vs cutoff "
            f"{result.hgb_cutoff} g/dL -> {classification_label(result.classification)}."
        ),
    )
