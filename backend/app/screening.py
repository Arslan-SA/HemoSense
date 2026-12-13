"""WHO 2024 haemoglobin screening logic and CBC input validation.

This module implements the rule-based haemoglobin screening that the manual
CBC screening endpoint reuses. It is intentionally separate from any ML model
so that clinical thresholds are transparent and can be audited.

Thresholds follow the WHO 2024 guideline on haemoglobin cutoffs to define
anaemia. They are defined as module-level constants and are NOT adjusted
independently here.
"""

import importlib.util
from dataclasses import dataclass
from pathlib import Path

# ---------------------------------------------------------------------------
# WHO 2024 haemoglobin cutoffs (g/dL) below which anaemia is defined.
# ---------------------------------------------------------------------------
_HGB_CUTOFF_UNDER_5 = 11.0      # children 6-59 months
_HGB_CUTOFF_5_11 = 11.5         # children 5-11 years
_HGB_CUTOFF_12_14 = 12.0        # children 12-14 years
_HGB_CUTOFF_NON_PREGNANT_WOMEN = 12.0   # women >= 15 years
_HGB_CUTOFF_PREGNANT_WOMEN = 11.0       # pregnant women
_HGB_CUTOFF_MEN = 13.0          # men >= 15 years

# ---------------------------------------------------------------------------
# Severity thresholds (g/dL) applied once a value is below its group cutoff.
# ---------------------------------------------------------------------------
_HGB_MILD_THRESHOLD = 10.0
_HGB_MODERATE_THRESHOLD = 7.0   # severe = < 7.0


def _cutoff_for(age: int, sex: str, pregnant: bool) -> float:
    """Return the WHO 2024 haemoglobin cutoff for a given demographic."""
    if age < 5:
        return _HGB_CUTOFF_UNDER_5
    if age <= 11:
        return _HGB_CUTOFF_5_11
    if age <= 14:
        return _HGB_CUTOFF_12_14
    if sex == "female" and pregnant:
        return _HGB_CUTOFF_PREGNANT_WOMEN
    if sex == "female":
        return _HGB_CUTOFF_NON_PREGNANT_WOMEN
    return _HGB_CUTOFF_MEN


@dataclass
class ScreeningResult:
    is_anaemic: bool
    classification: str  # "normal" | "mild" | "moderate" | "severe"
    hgb_cutoff: float
    haemoglobin_g_dl: float


def screen_haemoglobin(
    haemoglobin_g_dl: float,
    age: int,
    sex: str,
    pregnant: bool = False,
) -> ScreeningResult:
    """Classify anaemia using WHO 2024 haemoglobin cutoffs.

    Parameters
    ----------
    haemoglobin_g_dl:
        Haemoglobin concentration in g/dL.
    age:
        Patient age in years.
    sex:
        "male" or "female".
    pregnant:
        Whether the patient is pregnant (only relevant for females).

    Returns
    -------
    ScreeningResult
        Classification and the cutoff applied. Clinical thresholds are taken
        from the module-level WHO 2024 constants and are not modified here.
    """
    sex_norm = sex.strip().lower()
    pregnant = bool(pregnant)

    cutoff = _cutoff_for(age, sex_norm, pregnant)
    is_anaemic = haemoglobin_g_dl < cutoff

    if not is_anaemic:
        classification = "normal"
    elif haemoglobin_g_dl >= _HGB_MILD_THRESHOLD:
        classification = "mild"
    elif haemoglobin_g_dl >= _HGB_MODERATE_THRESHOLD:
        classification = "moderate"
    else:
        classification = "severe"

    return ScreeningResult(
        is_anaemic=is_anaemic,
        classification=classification,
        hgb_cutoff=cutoff,
        haemoglobin_g_dl=haemoglobin_g_dl,
    )


# ---------------------------------------------------------------------------
# Canonical frontend contract (POST /screening).
#
# The frontend (frontend/src/lib/api.ts + types/ocr.ts) and ml/src/screening.py
# define the canonical screening shape and severity bands
# (mild >= 11.0, moderate >= 8.0, severe < 8.0; age outside 5-65 or pregnancy
# -> not_evaluated). NOTE: the legacy /api/screening thresholds above
# (mild >= 10.0, severe < 7.0) differ from ml/src/screening.py; the legacy
# endpoint/tests are kept unchanged for backward compatibility and the
# discrepancy is flagged here rather than silently altered.
# ---------------------------------------------------------------------------

def _load_ml_screen_haemoglobin():
    path = Path(__file__).resolve().parents[2] / "ml" / "src" / "screening.py"
    spec = importlib.util.spec_from_file_location("_hemosense_ml_screening", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.screen_haemoglobin


_ml_screen_haemoglobin = _load_ml_screen_haemoglobin()


def clinical_flags(values: dict, patient) -> list:
    """Deterministic flags over confirmed values (not ML output)."""
    flags = []
    if values["rdw"] > 14.5:
        flags.append(f"Elevated RDW ({values['rdw']:g}%)")
    if values["mcv"] < 80:
        flags.append(f"Microcytosis (MCV {values['mcv']:g} fL)")
    if values["mcv"] > 100:
        flags.append(f"Macrocytosis (MCV {values['mcv']:g} fL)")
    if patient.altitude_m >= 1000:
        flags.append(f"Altitude {patient.altitude_m} m (WHO altitude adjustment context)")
    if patient.smoking == "current":
        flags.append("Current smoker (WHO Hb adjustment context)")
    if patient.pregnant:
        flags.append("Pregnancy: trimester-specific thresholds require clinician review")
    expected_hb = values["mch"] * values["rbc"] / 10
    if abs(values["haemoglobin"] - expected_hb) > 2.2:
        flags.append(
            "Hb inconsistent with MCH x RBC/10 "
            f"({expected_hb:.1f} g/dL expected) - check confirmed values"
        )
    return flags


def screen_canonical(values: dict, patient) -> dict:
    """Frontend-shaped screening result, delegating rules to ml/src/screening.py."""
    hb = values["haemoglobin"]
    raw = _ml_screen_haemoglobin(patient.age, hb, sex=patient.sex, pregnant=patient.pregnant)
    if raw.get("status") == "screening_complete":
        severity, cutoff = raw["severity"], raw["reference_cutoff_g_dl"]
        note = (
            f"WHO 2024 haemoglobin cutoff applied for age {patient.age}, "
            f"sex {patient.sex}: {cutoff:g} g/dL."
        )
        summary = (
            f"Haemoglobin ({hb:g} g/dL) is "
            + (
                f"at or above the WHO 2024 reference cutoff ({cutoff:g} g/dL) for this profile."
                if severity == "no_anaemia"
                else f"in the {severity} anaemia range (cutoff {cutoff:g} g/dL)."
            )
            + " Please review with a qualified healthcare professional."
        )
    else:
        severity, cutoff = "not_evaluated", None
        note = raw.get("message", "Clinical review required.")
        summary = (
            f"Haemoglobin was recorded at {hb:g} g/dL. {note} "
            "A qualified clinician should interpret these CBC indices directly."
        )
    return {
        "status": "screening_complete",
        "severity": severity,
        "haemoglobin_g_dl": hb,
        "reference_cutoff_g_dl": cutoff,
        "message": raw.get(
            "message",
            "Haemoglobin-based screening interpretation. Clinical review is required.",
        ),
        "demo": False,
        "who_rule_note": note,
        "plain_language_summary": summary,
        "clinical_flags": clinical_flags(values, patient),
    }


def classification_label(classification: str) -> str:
    """Human-readable label for a classification."""
    return {
        "normal": "Normal (no anaemia)",
        "mild": "Mild anaemia",
        "moderate": "Moderate anaemia",
        "severe": "Severe anaemia",
    }.get(classification, classification)
