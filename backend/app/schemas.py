"""Pydantic request/response schemas."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, condecimal, conint


# ---------------------------------------------------------------- patients --


class PatientBase(BaseModel):
    age: conint(ge=0, le=120) = Field(..., description="Patient age in years")
    sex: str = Field(..., description="male or female")
    pregnancy_status: str = Field(
        default="not_applicable",
        description="not_applicable, not_pregnant, or pregnant",
    )
    smoking_status: str = Field(
        default="never",
        description="never, former, or current",
    )
    altitude_of_residence: Optional[conint(ge=0)] = Field(
        default=None, description="Metres above sea level"
    )


class PatientCreate(PatientBase):
    pass


class PatientRead(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


# ----------------------------------------------------------------- cbc -----


class CBCReportBase(BaseModel):
    hgb: condecimal(ge=0, le=30) = Field(..., description="Haemoglobin (g/dL)")
    rbc: Optional[condecimal(ge=0, le=10)] = Field(
        None, description="RBC count (x10^12/L)"
    )
    mcv: Optional[condecimal(ge=0, le=200)] = Field(None, description="MCV (fL)")
    mch: Optional[condecimal(ge=0, le=60)] = Field(None, description="MCH (pg)")
    mchc: Optional[condecimal(ge=0, le=60)] = Field(None, description="MCHC (g/dL)")
    rdw: Optional[condecimal(ge=0, le=100)] = Field(None, description="RDW (%)")
    hematocrit: Optional[condecimal(ge=0, le=80)] = Field(None, description="Hematocrit (%)")
    wbc: Optional[condecimal(ge=0, le=100)] = Field(None, description="WBC count (x10^9/L)")
    platelets: Optional[condecimal(ge=0, le=2000)] = Field(
        None, description="Platelet count (x10^9/L)"
    )


class CBCReportCreate(CBCReportBase):
    patient_id: int = Field(..., description="Patient ID")


class CBCReportRead(CBCReportBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    created_at: datetime


# ----------------------------------------------------------------- results --


class ScreeningResultRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    cbc_report_id: int
    classification: str
    ml_prediction: Optional[float] = None
    ml_confidence: Optional[str] = None
    anomaly_flag: bool
    shap_explanation: Optional[str] = None
    clinician_notes: Optional[str] = None
    created_at: datetime


# --------------------------------------------------------------- screening --


class ScreeningRead(BaseModel):
    """Combined screening report returned to the clinician."""

    patient: PatientRead
    cbc_report: CBCReportRead
    screening_result: ScreeningResultRead


# ---------------------------------------------------------------- misc -----


class HealthResponse(BaseModel):
    status: str
    database: str
    ml_model_loaded: bool


# -------------------------------------------------------------- screening --


class ScreeningRequest(BaseModel):
    age: conint(ge=0, le=120) = Field(..., description="Patient age in years")
    sex: str = Field(..., description="male or female")
    pregnant: bool = Field(default=False, description="Is the patient pregnant?")
    haemoglobin_g_dl: condecimal(ge=0, le=30) = Field(
        ..., description="Haemoglobin (g/dL)"
    )
    rbc_million_per_ul: Optional[condecimal(ge=0, le=100)] = Field(
        None, description="RBC count (million/µL)"
    )
    pcv_percent: Optional[condecimal(ge=0, le=80)] = Field(
        None, description="Packed cell volume (%)"
    )
    mcv_fl: Optional[condecimal(ge=0, le=200)] = Field(None, description="MCV (fL)")
    mch_pg: Optional[condecimal(ge=0, le=60)] = Field(None, description="MCH (pg)")
    mchc_g_dl: Optional[condecimal(ge=0, le=60)] = Field(
        None, description="MCHC (g/dL)"
    )
    rdw_percent: Optional[condecimal(ge=0, le=100)] = Field(
        None, description="RDW (%)"
    )
    tlc_per_ul: Optional[condecimal(ge=0, le=200)] = Field(
        None, description="TLC / WBC count (per µL)"
    )
    platelets_per_ul: Optional[condecimal(ge=0, le=2000)] = Field(
        None, description="Platelet count (per µL)"
    )


class ScreeningResponse(BaseModel):
    is_anaemic: bool
    classification: str
    classification_label: str
    hgb_cutoff: float
    haemoglobin_g_dl: float
    patient_summary: str


# -------------------------------------------------------------- ocr ------


class OCRField(BaseModel):
    """A single value extracted by the OCR module (to be implemented by
    another team). Each value carries an extraction confidence score and a
    missing-value indicator so the frontend can prompt the user for
    confirmation before screening."""

    value: Optional[float] = None
    confidence: Optional[float] = Field(
        None, ge=0, le=1, description="OCR extraction confidence (0-1)"
    )
    missing: bool = Field(
        default=False, description="True if the value could not be extracted"
    )
    review_warning: Optional[str] = Field(
        None, description="Manual-review warning from the OCR module"
    )


class OCRPatient(BaseModel):
    age: OCRField
    sex: OCRField


class OCRCBC(BaseModel):
    haemoglobin_g_dl: OCRField
    rbc_million_per_ul: Optional[OCRField] = None
    pcv_percent: Optional[OCRField] = None
    mcv_fl: Optional[OCRField] = None
    mch_pg: Optional[OCRField] = None
    mchc_g_dl: Optional[OCRField] = None
    rdw_percent: Optional[OCRField] = None
    tlc_per_ul: Optional[OCRField] = None
    platelets_per_ul: Optional[OCRField] = None


class OCRResult(BaseModel):
    """Structured OCR output produced by the (separately developed) OCR module.

    The backend is designed to accept this shape. PaddleOCR / extraction logic
    is intentionally NOT implemented here.
    """

    patient: OCRPatient
    cbc: OCRCBC
    overall_confidence: Optional[float] = Field(
        None, ge=0, le=1, description="Overall extraction confidence (0-1)"
    )
    needs_manual_review: bool = Field(
        default=False,
        description="True if any value falls below the review threshold",
    )


# ------------------------------------------------------------- ocr submit -


class OCRSubmissionRequest(BaseModel):
    """Request body for the OCR module to submit extracted results for an
    uploaded report. Sent by the OCR team's module, not by the frontend."""

    upload_id: str = Field(..., description="Upload ID returned by POST /api/upload")
    result: OCRResult = Field(..., description="Structured OCR extraction output")


class OCRFetchResponse(BaseModel):
    """Response returned to the frontend so it can display extracted values
    for user confirmation before screening."""

    upload_id: str
    ocr_status: str  # "pending" | "completed" | "failed"
    result: Optional[OCRResult] = None
    needs_manual_review: bool = False


# --------------------------------------------------------- ocr confirmed -


class OCRConfirmedScreeningRequest(BaseModel):
    """Request body sent by the frontend after the user has confirmed (or
    corrected) OCR-extracted values. Fields mirror ScreeningRequest but are
    sourced from OCR output plus user confirmation."""

    upload_id: str = Field(..., description="Upload ID the values came from")
    age: conint(ge=0, le=120) = Field(..., description="Patient age in years")
    sex: str = Field(..., description="male or female")
    pregnant: bool = Field(default=False, description="Is the patient pregnant?")
    haemoglobin_g_dl: condecimal(ge=0, le=30) = Field(
        ..., description="Haemoglobin (g/dL)"
    )
    rbc_million_per_ul: Optional[condecimal(ge=0, le=100)] = Field(
        None, description="RBC count (million/µL)"
    )
    pcv_percent: Optional[condecimal(ge=0, le=80)] = Field(
        None, description="Packed cell volume (%)"
    )
    mcv_fl: Optional[condecimal(ge=0, le=200)] = Field(None, description="MCV (fL)")
    mch_pg: Optional[condecimal(ge=0, le=60)] = Field(None, description="MCH (pg)")
    mchc_g_dl: Optional[condecimal(ge=0, le=60)] = Field(
        None, description="MCHC (g/dL)"
    )
    rdw_percent: Optional[condecimal(ge=0, le=100)] = Field(
        None, description="RDW (%)"
    )
    tlc_per_ul: Optional[condecimal(ge=0, le=200)] = Field(
        None, description="TLC / WBC count (per µL)"
    )
    platelets_per_ul: Optional[condecimal(ge=0, le=2000)] = Field(
        None, description="Platelet count (per µL)"
    )
