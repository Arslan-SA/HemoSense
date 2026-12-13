"""WHO 2024 haemoglobin screening logic and CBC input validation.

This module implements the rule-based haemoglobin screening that the manual
CBC screening endpoint reuses. It is intentionally separate from any ML model
so that clinical thresholds are transparent and can be audited.

Thresholds follow the WHO 2024 guideline on haemoglobin cutoffs to define
anaemia. They are defined as module-level constants and are NOT adjusted
independently here.
"""

from dataclasses import dataclass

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


def classification_label(classification: str) -> str:
    """Human-readable label for a classification."""
    return {
        "normal": "Normal (no anaemia)",
        "mild": "Mild anaemia",
        "moderate": "Moderate anaemia",
        "severe": "Severe anaemia",
    }.get(classification, classification)
