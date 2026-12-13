
def screen_haemoglobin(age, hgb, sex=None, pregnant=False):
    """
    WHO 2024 haemoglobin-based screening interpretation.
    HGB must be in g/dL.

    This is a screening aid, not a diagnosis.
    """

    if age is None or hgb is None:
        return {
            "status": "insufficient_data",
            "message": "Age and haemoglobin are required."
        }

    if age < 5:
        return {
            "status": "outside_supported_range",
            "message": "This prototype does not support children below 5."
        }

    if pregnant:
        return {
            "status": "clinical_review_required",
            "message": "Pregnancy-specific thresholds are not implemented."
        }

    # Children 5–11 years
    if 5 <= age <= 11:
        no_anemia = 11.5
        mild = 11.0

    # Children 12–14 years
    elif 12 <= age <= 14:
        no_anemia = 12.0
        mild = 11.0

    # Adults 15–65 years
    elif 15 <= age <= 65:
        if sex not in ("male", "female"):
            return {
                "status": "insufficient_context",
                "message": "Verified sex is required for this age group."
            }

        no_anemia = 13.0 if sex == "male" else 12.0
        mild = 11.0

    else:
        return {
            "status": "outside_supported_range",
            "message": "WHO 2024 table used by this prototype does not specify a cutoff for this age group."
        }

    if hgb >= no_anemia:
        severity = "no_anaemia"
    elif hgb >= mild:
        severity = "mild"
    elif hgb >= 8.0:
        severity = "moderate"
    else:
        severity = "severe"

    return {
        "status": "screening_complete",
        "severity": severity,
        "haemoglobin_g_dl": hgb,
        "reference_cutoff_g_dl": no_anemia,
        "message": "Haemoglobin-based screening interpretation. Clinical review is required."
    }

