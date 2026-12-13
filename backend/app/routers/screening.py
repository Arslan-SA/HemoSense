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


# ------------------------------------------------------- canonical contract
# POST /screening {values, patient} -> frontend ScreeningResult, persisted as
# Patient + CBCReport + ScreeningResult. GET/PATCH /cases serve the clinician
# dashboard (ClinicianCaseRecord shape). Registered without the /api prefix.

from datetime import datetime, timezone

from fastapi import HTTPException, Query
from sqlalchemy import select

from app.models import (
    CBCReport,
    Classification,
    OcrExtraction,
    Patient,
    PregnancyStatus,
    ScreeningResult as ScreeningResultModel,
    Sex,
    SmokingStatus,
)
from app.schemas import (
    CANONICAL_UNITS,
    PARAMETER_KEYS,
    CanonicalScreeningRequest,
    CanonicalScreeningResult,
    CasePatch,
    CaseRecord,
    ConfirmedValue,
    ConfirmedValues,
    HistoryPoint,
    PatientDetails,
)
from app.screening import screen_canonical

canonical_router = APIRouter(tags=["screening"])


def _patient_details(patient: Patient) -> PatientDetails:
    return PatientDetails(
        age=patient.age,
        sex=patient.sex.value,
        pregnant=patient.pregnancy_status == PregnancyStatus.pregnant,
        smoking=patient.smoking_status.value,
        altitude_m=patient.altitude_of_residence or 0,
    )


def _case_record(db, result: ScreeningResultModel) -> CaseRecord:
    report = result.cbc_report
    units = report.value_units or {}
    col = {
        "haemoglobin": report.hgb, "rbc": report.rbc, "pcv": report.hematocrit,
        "mcv": report.mcv, "mch": report.mch, "mchc": report.mchc,
        "rdw": report.rdw, "tlc": report.wbc, "platelet_count": report.platelets,
    }
    values = ConfirmedValues(**{
        k: ConfirmedValue(value=col[k], unit=units.get(k) or CANONICAL_UNITS[k])
        for k in PARAMETER_KEYS
    })
    payload = dict(result.screening_payload or {})
    payload.setdefault("status", "screening_complete")
    if "severity" not in payload:
        payload["severity"] = (
            "no_anaemia" if result.classification == Classification.normal
            else result.classification.value
        )
        payload["haemoglobin_g_dl"] = report.hgb
        payload["message"] = "Haemoglobin-based screening interpretation. Clinical review is required."
    history_rows = db.execute(
        select(CBCReport)
        .where(CBCReport.patient_id == report.patient_id)
        .order_by(CBCReport.created_at, CBCReport.id)
    ).scalars().all()
    screening = CanonicalScreeningResult(**payload, id=result.id, patient_id=report.patient_id)
    ts = result.created_at
    return CaseRecord(
        id=str(result.id),
        label=f"Screening #{result.id}",
        timestamp=ts.isoformat() if ts else "",
        sourceType=result.source_type or "manual_entry",
        reviewStatus=result.review_status or "pending",
        patient=_patient_details(report.patient),
        values=values,
        screening=screening,
        notes=result.clinician_notes or "",
        history=[
            HistoryPoint(
                date=r.created_at.date().isoformat() if r.created_at else "",
                hb=r.hgb, mcv=r.mcv or 0.0,
            )
            for r in history_rows
        ],
    )


@canonical_router.post(
    "/screening", response_model=CanonicalScreeningResult, status_code=201,
    tags=["screening"], summary="Canonical screening (frontend contract)",
)
def canonical_screening(request: CanonicalScreeningRequest, db: DbSession):
    extraction = None
    if request.ocr_extraction_id:
        extraction = db.get(OcrExtraction, request.ocr_extraction_id)
        if extraction is None:
            raise HTTPException(status_code=404, detail="OCR extraction not found")

    p = request.patient
    patient = Patient(
        age=p.age,
        sex=Sex(p.sex),
        pregnancy_status=(
            PregnancyStatus.not_applicable if p.sex == "male"
            else PregnancyStatus.pregnant if p.pregnant
            else PregnancyStatus.not_pregnant
        ),
        smoking_status=SmokingStatus(p.smoking),
        altitude_of_residence=p.altitude_m,
    )
    db.add(patient)
    db.flush()

    v = request.values.values_only()
    report = CBCReport(
        patient_id=patient.id,
        hgb=v["haemoglobin"], rbc=v["rbc"], mcv=v["mcv"], mch=v["mch"],
        mchc=v["mchc"], rdw=v["rdw"], hematocrit=v["pcv"], wbc=v["tlc"],
        platelets=v["platelet_count"], value_units=request.values.units_only(),
    )
    db.add(report)
    db.flush()

    payload = screen_canonical(v, p)
    classification = (
        Classification.normal if payload["severity"] == "no_anaemia"
        else Classification(payload["severity"])
    )
    result = ScreeningResultModel(
        cbc_report_id=report.id,
        classification=classification,
        clinician_notes="",
        review_status="pending",
        source_type=request.source_type,
        screening_payload=payload,
    )
    db.add(result)
    db.flush()
    if extraction is not None:
        extraction.screening_result_id = result.id
    db.commit()
    db.refresh(result)
    return CanonicalScreeningResult(
        **payload, id=result.id, patient_id=patient.id, created_at=result.created_at,
    )


@canonical_router.get("/cases", response_model=list[CaseRecord], tags=["screening"])
def list_cases(
    db: DbSession,
    review_status: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    source_type: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    stmt = select(ScreeningResultModel).order_by(ScreeningResultModel.created_at.desc(), ScreeningResultModel.id.desc())
    if review_status:
        stmt = stmt.where(ScreeningResultModel.review_status == review_status)
    if source_type:
        stmt = stmt.where(ScreeningResultModel.source_type == source_type)
    if severity:
        mapped = Classification.normal if severity == "no_anaemia" else None
        try:
            stmt = stmt.where(ScreeningResultModel.classification == (mapped or Classification(severity)))
        except ValueError:
            raise HTTPException(status_code=422, detail=f"Unknown severity '{severity}'")
    rows = db.execute(stmt.limit(limit).offset(offset)).scalars().all()
    return [_case_record(db, r) for r in rows]


@canonical_router.get("/cases/{case_id}", response_model=CaseRecord, tags=["screening"])
def get_case(case_id: int, db: DbSession):
    result = db.get(ScreeningResultModel, case_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Case not found")
    return _case_record(db, result)


@canonical_router.patch("/cases/{case_id}", response_model=CaseRecord, tags=["screening"])
def patch_case(case_id: int, payload: CasePatch, db: DbSession):
    result = db.get(ScreeningResultModel, case_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Case not found")
    if payload.notes is not None:
        result.clinician_notes = payload.notes
    if payload.review_status is not None:
        result.review_status = payload.review_status
    db.commit()
    db.refresh(result)
    return _case_record(db, result)
