"""SQLAlchemy database models."""

import enum
from datetime import datetime
from typing import Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Sex(str, enum.Enum):
    male = "male"
    female = "female"


class PregnancyStatus(str, enum.Enum):
    not_applicable = "not_applicable"
    not_pregnant = "not_pregnant"
    pregnant = "pregnant"


class SmokingStatus(str, enum.Enum):
    never = "never"
    former = "former"
    current = "current"


class Classification(str, enum.Enum):
    normal = "normal"  # frontend "no_anaemia"
    mild = "mild"
    moderate = "moderate"
    severe = "severe"
    not_evaluated = "not_evaluated"  # profile outside ml/src/screening.py scope


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    sex: Mapped[Sex] = mapped_column(Enum(Sex), nullable=False)
    pregnancy_status: Mapped[PregnancyStatus] = mapped_column(
        Enum(PregnancyStatus), default=PregnancyStatus.not_applicable, nullable=False
    )
    smoking_status: Mapped[SmokingStatus] = mapped_column(
        Enum(SmokingStatus), default=SmokingStatus.never, nullable=False
    )
    altitude_of_residence: Mapped[Optional[int]] = mapped_column(
        Integer, nullable=True
    )  # metres above sea level
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    cbc_reports: Mapped[list["CBCReport"]] = relationship(
        back_populates="patient", cascade="all, delete-orphan"
    )


class CBCReport(Base):
    __tablename__ = "cbc_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # CBC values (g/dL unless noted)
    hgb: Mapped[float] = mapped_column(Float, nullable=False)  # haemoglobin
    rbc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # x10^12/L
    mcv: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # fL
    mch: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # pg
    mchc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # g/dL
    rdw: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # %
    hematocrit: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # %
    wbc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # x10^9/L
    platelets: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # x10^9/L
    # User-confirmed units keyed by canonical CBC field name
    # (haemoglobin, rbc, pcv, mcv, mch, mchc, rdw, tlc, platelet_count).
    value_units: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    patient: Mapped["Patient"] = relationship(back_populates="cbc_reports")
    screening_results: Mapped[list["ScreeningResult"]] = relationship(
        back_populates="cbc_report", cascade="all, delete-orphan"
    )


class ScreeningResult(Base):
    __tablename__ = "screening_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cbc_report_id: Mapped[int] = mapped_column(
        ForeignKey("cbc_reports.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    classification: Mapped[Classification] = mapped_column(
        Enum(Classification), nullable=False
    )
    ml_prediction: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # probability
    ml_confidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    anomaly_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    shap_explanation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON
    clinician_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # Clinician dashboard state (canonical /cases endpoints).
    review_status: Mapped[str] = mapped_column(
        String, default="pending", nullable=False
    )  # "pending" | "reviewed"
    source_type: Mapped[str] = mapped_column(
        String, default="manual_entry", nullable=False
    )  # "ocr_upload" | "manual_entry"
    # Full frontend ScreeningResult payload (status, cutoff, flags, summary...).
    screening_payload: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    cbc_report: Mapped["CBCReport"] = relationship(back_populates="screening_results")


class OcrExtraction(Base):
    """Stored OCR document returned by ``ocr.service.process_bytes``."""

    __tablename__ = "ocr_extractions"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    file_name: Mapped[str] = mapped_column(String, nullable=False, default="")
    file_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, nullable=False)
    parameters: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    missing_parameters: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    review_required: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    warnings: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    issues: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    source: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    message: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Set when a screening is created from this extraction's confirmed values.
    screening_result_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("screening_results.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
