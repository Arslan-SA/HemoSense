"""CBC parameter parsing for HemoSense.

This module turns raw OCR lines into a standardised, reviewable JSON
document.  It does **not** perform any clinical interpretation: it only
reports what the OCR engine read, how confident it is, and what needs a
human check.

Public entry point:
    parse_cbc(ocr_result) -> dict

The parser keeps the historical keys ``status``, ``parameters`` and
``issues`` and adds ``missing_parameters``, ``review_required``,
``warnings`` and ``source`` so the output matches the documented
backend contract.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


# CBC parameter names and common report variations.
CBC_LABELS = {
    "haemoglobin": [
        "haemoglobin", "hemoglobin", "hgb", "hb",
        "haemoglobin concentration", "hemoglobin concentration",
        "haemoglobin level", "hemoglobin level",
    ],
    "rbc": [
        "rbc count", "red blood cell count", "rbc", "rbcs",
        "red cell count", "red blood cells", "erythrocyte count",
        "total rbc count",
    ],
    "pcv": [
        "pcv", "packed cell volume", "haematocrit", "hematocrit",
        "hct", "packed cell volume pcv", "haematocrit pcv",
    ],
    "mcv": [
        "mcv", "mean corpuscular volume", "mean cell volume",
    ],
    "mch": [
        "mch", "mean corpuscular haemoglobin",
        "mean corpuscular hemoglobin", "mean cell haemoglobin",
        "mean cell hemoglobin",
    ],
    "mchc": [
        "mchc", "mean corpuscular haemoglobin concentration",
        "mean corpuscular hemoglobin concentration",
        "mean cell haemoglobin concentration",
        "mean cell hemoglobin concentration",
    ],
    "rdw": [
        "rdw-cv", "rdw cv", "rdw", "red cell distribution width",
        "red blood cell distribution width",
    ],
    "tlc": [
        "total leucocyte count", "total leukocyte count",
        "total wbc count", "total white blood cell count",
        "white blood cell count", "wbc count",
        "white cell count", "tlc", "wbc",
    ],
    "platelet_count": [
        "platelet count", "platelet number", "platelets",
        "platelet", "plt",
    ],
}

REQUIRED_PARAMETERS = [
    "haemoglobin",
    "rbc",
    "pcv",
    "mcv",
    "mch",
    "mchc",
    "rdw",
    "tlc",
    "platelet_count",
]

DISPLAY_NAMES = {
    "haemoglobin": "Haemoglobin (HGB)",
    "rbc": "RBC count",
    "pcv": "Haematocrit (HCT/PCV)",
    "mcv": "MCV",
    "mch": "MCH",
    "mchc": "MCHC",
    "rdw": "RDW-CV",
    "tlc": "Total leucocyte count (TLC/WBC)",
    "platelet_count": "Platelet count",
}

# Units are only used to *check* a detected unit, never to invent one.
EXPECTED_UNITS = {
    "haemoglobin": {"g/dl", "gm/dl", "g/l"},
    "tlc": {
        "/cumm", "/cu.mm", "/ul", "10^3/ul", "x10^3/ul", "cells/cumm",
    },
    "rbc": {
        "million/cumm", "million/cu.mm", "million/ul", "10^6/ul",
        "x10^6/ul", "/pl",
    },
    "pcv": {"%", "l/l"},
    "mcv": {"fl"},
    "mch": {"pg"},
    "mchc": {"g/dl", "gm/dl", "g/l"},
    "rdw": {"%"},
    "platelet_count": {
        "/cumm", "/cu.mm", "/ul", "10^3/ul", "x10^3/ul",
        "lakh/cumm", "lakhs/cumm", "cells/cumm",
    },
}

# Words that mark a section heading rather than a measurable parameter.
HEADING_WORDS = {"indices", "index", "profile", "panel"}

LOW_CONFIDENCE_THRESHOLD = 0.80
MAX_HORIZONTAL_GAP = 300  # pixels on the rendered page

# Bounding boxes are expected as [x0, y0, x1, y1]; polygons are converted.
NUMBER_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])[-+]?\d[\d,]*(?:\.\d+)?(?![A-Za-z0-9])"
)

DATE_PATTERN = re.compile(
    r"\b(?:\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}"
    r"|\d{4}[/\-.]\d{1,2}[/\-.]\d{1,2})\b"
)

TIME_PATTERN = re.compile(
    r"\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?\b",
    re.IGNORECASE,
)

RANGE_PATTERN = re.compile(
    r"[-+]?\d[\d,]*(?:\.\d+)?\s*(?:-|–|—|\bto\b)\s*"
    r"[-+]?\d[\d,]*(?:\.\d+)?",
    re.IGNORECASE,
)

# Report flags such as ``15H`` / ``9L`` are not part of the number.
FLAG_PATTERN = re.compile(r"(?<=\d)[HL]\b")

UNIT_PREFIX = (
    r"(?:g|mg|gm|mcg|ug|ng|mmol|umol|miu|iu|u|mm|cells?|million|mil"
    r"|lakhs?|thou|thousand|x?10\^?\d+|fl|pg|%)"
)

UNIT_PATTERN = re.compile(
    rf"^(?:{UNIT_PREFIX}(?:/[A-Za-z0-9.µμ]+|%)?|/[A-Za-z0-9.µμ]+)$",
    re.IGNORECASE,
)

# Magnitudes such as ``x10^3`` / ``10*3`` are part of a unit, not a value.
SCIENTIFIC_PATTERN = re.compile(
    r"[xX]?\s*10\s*(?:\^|\*)\s*\d{1,2}"
)

REVIEW_WARNING_CODES = {
    "missing_parameter",
    "missing_value",
    "missing_coordinates",
    "ambiguous_value",
    "multiple_readings",
    "low_confidence",
    "confidence_missing",
    "unit_not_found",
    "unexpected_unit",
    "suspicious_value",
    "page_render_failed",
    "page_ocr_failed",
    "page_no_text_detected",
    "no_text_detected",
    "no_text_extracted",
}


def normalize_text(text: str) -> str:
    """Lower-case and collapse punctuation for label matching."""

    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9\s-]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


class _AliasIndex:
    """Aliases sorted so longer names win over shorter abbreviations."""

    def __init__(self):
        aliases = []

        for parameter, names in CBC_LABELS.items():
            for alias in names:
                aliases.append((parameter, normalize_text(alias)))

        aliases.sort(key=lambda item: len(item[1]), reverse=True)
        self.aliases = aliases


_ALIAS_INDEX = _AliasIndex()


def _is_negative_context(parameter: str, normalized: str) -> bool:
    """Reject look-alike tests that must not map to a CBC parameter."""

    tokens = set(re.split(r"[\s\-/]+", normalized))

    if parameter == "rdw" and "sd" in tokens and "cv" not in tokens:
        return True

    if parameter == "haemoglobin" and tokens & {
        "a1c", "hba1c", "glycated", "glycosylated", "electrophoresis",
    }:
        return True

    if parameter == "rbc" and tokens & {"indices", "morphology"}:
        return True

    if parameter == "platelet_count" and tokens & {
        "distribution", "width", "volume", "crit", "pct",
    }:
        return True

    return False


def find_label(text: str):
    """Return the CBC parameter a line names, or ``None``."""

    normalized = normalize_text(text)

    if not normalized:
        return None

    if set(normalized.split()) & HEADING_WORDS:
        return None

    for parameter, alias in _ALIAS_INDEX.aliases:
        pattern = r"(?<![a-z0-9])" + re.escape(alias) + r"(?![a-z0-9])"

        if not re.search(pattern, normalized):
            continue

        if _is_negative_context(parameter, normalized):
            continue

        return parameter

    return None


def extract_numbers(text: str) -> list[float]:
    """Return every number in ``text`` (public, historical behaviour)."""

    values = []

    for match in NUMBER_PATTERN.findall(text):
        try:
            values.append(float(match.replace(",", "")))
        except ValueError:
            continue

    return values


def get_box_center(box: Any):
    """Return the centre of an ``[x0, y0, x1, y1]`` box."""

    if box is None:
        return None

    try:
        x1, y1, x2, y2 = box
        return (
            (float(x1) + float(x2)) / 2,
            (float(y1) + float(y2)) / 2,
        )
    except (TypeError, ValueError):
        return None


def _box(box: Any):
    if box is None:
        return None

    try:
        if len(box) != 4:
            return None
        return tuple(float(value) for value in box)
    except (TypeError, ValueError):
        return None


def _same_row(first, second) -> bool:
    """True when two boxes sit on the same visual row."""

    first_height = first[3] - first[1]
    second_height = second[3] - second[1]

    if first_height <= 0 or second_height <= 0:
        return False

    overlap = min(first[3], second[3]) - max(first[1], second[1])

    if overlap > 0 and overlap / min(first_height, second_height) >= 0.25:
        return True

    first_center = (first[1] + first[3]) / 2
    second_center = (second[1] + second[3]) / 2

    return (
        abs(first_center - second_center)
        <= 0.5 * min(first_height, second_height)
    )


def _strip_noise(text: str) -> str:
    """Remove dates, times and reference ranges before reading numbers."""

    cleaned = DATE_PATTERN.sub(" ", text)
    cleaned = TIME_PATTERN.sub(" ", cleaned)
    cleaned = RANGE_PATTERN.sub(" ", cleaned)
    cleaned = FLAG_PATTERN.sub(" ", cleaned)
    return cleaned


def _value_matches(text: str) -> list:
    """Numbers that can be measured values.

    Scientific-notation magnitudes (``x10^3``) are masked with spaces of
    the same length so match positions still line up with the cleaned
    text used for unit extraction.
    """

    cleaned = _strip_noise(text)
    masked = SCIENTIFIC_PATTERN.sub(
        lambda match: " " * len(match.group()), cleaned
    )
    return list(NUMBER_PATTERN.finditer(masked))


def _looks_like_unit(text: str):
    """Return the unit token if ``text`` is a unit, else ``None``."""

    token = text.strip().strip(".,;:()[]")
    token = token.replace("：", "").strip()

    if not token:
        return None

    if re.fullmatch(r"[\d.,]+", token):
        return None

    if find_label(token) is not None:
        return None

    if UNIT_PATTERN.match(token):
        return token

    return None


def _unit_key(unit: str) -> str:
    """Normalise a unit for comparison (not for display)."""

    key = re.sub(r"\s+", "", unit.lower())
    return key.replace("µ", "u").replace("μ", "u")


def _unit_in_line(text: str, match) -> str | None:
    """Unit attached to a number on the same line, if present."""

    cleaned = _strip_noise(text)

    for token in cleaned[match.end():].split():
        unit = _looks_like_unit(token)
        if unit:
            return unit

    head = cleaned[:match.start()].split()

    if head:
        unit = _looks_like_unit(head[-1])
        if unit:
            return unit

    return None


def _find_unit_in_text(text: str) -> str | None:
    for token in text.split():
        unit = _looks_like_unit(token)
        if unit:
            return unit
    return None


def _in_x_range(box, column, padding: float = 6) -> bool:
    if column is None:
        return False

    center = (box[0] + box[2]) / 2
    return (column[0] - padding) <= center <= (column[2] + padding)


def detect_columns(lines: list) -> dict:
    """Detect RESULT / REFERENCE RANGE / UNIT column headers."""

    columns = {}

    for line in lines:
        normalized = normalize_text(str(line.get("text") or ""))
        box = _box(line.get("bounding_box"))

        if box is None:
            continue

        if re.fullmatch(
            r"(result|results|value|values|observed|observed value)",
            normalized,
        ):
            columns.setdefault("result", box)
        elif "ref" in normalized and "range" in normalized:
            columns.setdefault("reference", box)
        elif re.fullmatch(r"(unit|units)", normalized):
            columns.setdefault("unit", box)
        elif re.fullmatch(
            r"(test|test name|test description|investigation)",
            normalized,
        ):
            columns.setdefault("test", box)

    return columns


def _combine_confidence(first, second):
    """Conservative parameter confidence: the weaker OCR confidence."""

    values = [
        float(value)
        for value in (first, second)
        if isinstance(value, (int, float))
    ]

    if not values:
        return None

    return round(max(0.0, min(1.0, min(values))), 4)


def _select_value(
    lines: list,
    label_index: int,
    label_box,
    label_line: dict,
    columns: dict,
    used_lines: set,
):
    """Find the numeric value that belongs to a label using geometry."""

    result_column = columns.get("result")
    reference_column = columns.get("reference")
    page = label_line.get("page")
    candidates = []

    # Coordinates scale with the rendered page size (PDF rasterisation,
    # high-resolution scans), so the allowed label→value gap must scale too.
    page_right = 0.0

    for line in lines:
        if line.get("page") != page:
            continue
        box = _box(line.get("bounding_box"))
        if box is not None:
            page_right = max(page_right, box[2])

    max_gap = max(MAX_HORIZONTAL_GAP, 0.5 * page_right)

    for index, line in enumerate(lines):
        if index == label_index or index in used_lines:
            continue

        if line.get("page") != page:
            continue

        text = str(line.get("text") or "")

        # Never use another parameter's label as a value.
        if find_label(text) is not None:
            continue

        matches = _value_matches(text)

        if len(matches) != 1:
            continue

        candidate_box = _box(line.get("bounding_box"))

        if candidate_box is None:
            continue

        if not _same_row(label_box, candidate_box):
            continue

        in_result = (
            _in_x_range(candidate_box, result_column)
            if result_column else False
        )
        in_reference = (
            _in_x_range(candidate_box, reference_column)
            if reference_column else False
        )

        # Values must be to the right of the label. If the report has a
        # detected RESULT column, trust it even on very wide pages.
        gap = candidate_box[0] - label_box[2]

        if gap < -15 or (gap > max_gap and not in_result):
            continue

        candidates.append({
            "index": index,
            "value": float(matches[0].group().replace(",", "")),
            "unit": _unit_in_line(text, matches[0]),
            "line": line,
            "gap": gap,
            "in_result": in_result,
            "in_reference": in_reference,
        })

    if not candidates:
        return None, "missing"

    # Never assign a reference-range number as a measured value.
    candidates = [item for item in candidates if not item["in_reference"]]

    if not candidates:
        return None, "missing"

    preferred = [item for item in candidates if item["in_result"]]

    if preferred:
        candidates = preferred

    candidates.sort(key=lambda item: item["gap"])

    # Avoid choosing between equally close candidates.
    if (
        len(candidates) > 1
        and abs(candidates[0]["gap"] - candidates[1]["gap"]) < 5
    ):
        return None, "ambiguous"

    return candidates[0], None


def _find_row_unit(
    lines: list,
    label_box,
    label_line: dict,
    parameter: str,
) -> str | None:
    """Find a unit cell on the same row as the label."""

    page = label_line.get("page")
    label_center = (label_box[1] + label_box[3]) / 2
    candidates = []

    for line in lines:
        if line is label_line or line.get("page") != page:
            continue

        unit = _looks_like_unit(str(line.get("text") or ""))

        if unit is None:
            continue

        box = _box(line.get("bounding_box"))

        if box is None:
            continue

        if box[0] < label_box[2] - 10:
            continue

        if not _same_row(label_box, box):
            continue

        candidates.append({
            "unit": unit,
            "distance": abs((box[1] + box[3]) / 2 - label_center),
            "expected": _unit_key(unit) in EXPECTED_UNITS.get(
                parameter, set()
            ),
        })

    if not candidates:
        return None

    preferred = [item for item in candidates if item["expected"]]
    pool = preferred or candidates
    pool.sort(key=lambda item: item["distance"])

    return pool[0]["unit"]


def _warn(warnings: list, parameter, code: str, message: str, page=None):
    warning = {"code": code, "message": message}

    if parameter is not None:
        warning["parameter"] = parameter

    if page is not None:
        warning["page"] = page

    if warning not in warnings:
        warnings.append(warning)


def _finalise_single(parameter: str, reading: dict, warnings: list) -> dict:
    """Add parameter-level flags without changing the measured value."""

    entry = {
        key: reading.get(key)
        for key in (
            "value", "unit", "confidence", "label_confidence",
            "value_confidence", "source_text", "page",
            "label_text", "value_text", "bounding_box",
        )
    }

    flags = []
    confidence = reading.get("confidence")

    if confidence is None:
        flags.append("confidence_missing")
        _warn(
            warnings,
            parameter,
            "confidence_missing",
            "No OCR confidence was available for this value.",
            page=reading.get("page"),
        )
    elif confidence < LOW_CONFIDENCE_THRESHOLD:
        flags.append("low_confidence")
        _warn(
            warnings,
            parameter,
            "low_confidence",
            f"OCR confidence {confidence:.2f} is below "
            f"{LOW_CONFIDENCE_THRESHOLD:.2f}.",
            page=reading.get("page"),
        )

    unit = reading.get("unit")

    if not unit:
        flags.append("unit_missing")
        _warn(
            warnings,
            parameter,
            "unit_not_found",
            "No unit was found for this value; confirm it before use.",
            page=reading.get("page"),
        )
    elif _unit_key(unit) not in EXPECTED_UNITS.get(parameter, set()):
        flags.append("unexpected_unit")
        _warn(
            warnings,
            parameter,
            "unexpected_unit",
            f"Detected unit '{unit}' does not match the expected unit "
            "for this parameter; confirm it.",
            page=reading.get("page"),
        )

    value = reading.get("value")

    if isinstance(value, (int, float)) and value < 0:
        flags.append("suspicious_value")
        _warn(
            warnings,
            parameter,
            "suspicious_value",
            "A negative value was read; confirm the report manually.",
            page=reading.get("page"),
        )

    entry["flags"] = flags
    return entry


def _finalise_readings(readings: dict, issues: list, warnings: list) -> dict:
    parameters = {}

    for parameter, items in readings.items():
        if len(items) == 1:
            parameters[parameter] = _finalise_single(
                parameter, items[0], warnings
            )
            continue

        values = [item["value"] for item in items]

        # The same number read twice is not a conflict.
        if all(abs(value - values[0]) < 1e-9 for value in values):
            best = max(
                items,
                key=lambda item: (
                    item["confidence"]
                    if isinstance(item["confidence"], (int, float))
                    else -1
                ),
            )
            entry = _finalise_single(parameter, best, warnings)
            entry["flags"].append("duplicate_label")
            _warn(
                warnings,
                parameter,
                "duplicate_label",
                "The same value was read from more than one label.",
                page=best.get("page"),
            )
            parameters[parameter] = entry
            continue

        parameters[parameter] = {
            "status": "ambiguous",
            "candidates": [dict(item) for item in items],
            "unit": None,
            "confidence": None,
            "page": items[0].get("page"),
        }
        issues.append({
            "parameter": parameter,
            "type": "multiple_readings",
            "message": (
                "Multiple different values were associated with this "
                "parameter."
            ),
        })
        _warn(
            warnings,
            parameter,
            "multiple_readings",
            "Conflicting values were found for this parameter; review "
            "manually.",
        )

    return parameters


def parse_cbc(ocr_result: dict) -> dict:
    """Parse OCR lines into the standardised HemoSense OCR response."""

    lines = list(ocr_result.get("extracted_lines") or [])
    columns = detect_columns(lines)

    readings: dict = {}
    issues: list = []
    warnings: list = []
    used_lines: set = set()

    def add_issue(parameter, issue_type, line, message: str):
        issues.append({
            "parameter": parameter,
            "type": issue_type,
            "source_text": (line or {}).get("text"),
            "message": message,
        })

    def add_reading(
        parameter,
        label_line,
        value_line,
        value,
        unit,
        same_line,
    ):
        label_confidence = label_line.get("confidence")
        value_confidence = (
            label_confidence if same_line else value_line.get("confidence")
        )
        label_text = str(label_line.get("text") or "").strip()
        value_text = str(value_line.get("text") or "").strip()

        readings.setdefault(parameter, []).append({
            "value": float(value),
            "unit": unit,
            "confidence": _combine_confidence(
                label_confidence, value_confidence
            ),
            "label_confidence": label_confidence,
            "value_confidence": value_confidence,
            "source_text": (
                label_text if same_line
                else f"{label_text} {value_text}".strip()
            ),
            "page": value_line.get("page", label_line.get("page")),
            "label_text": label_text,
            "value_text": value_text,
            "bounding_box": value_line.get("bounding_box"),
        })

    # PASS 1: label and value on the same OCR line.
    for index, line in enumerate(lines):
        text = str(line.get("text") or "")
        parameter = find_label(text)

        if parameter is None:
            continue

        matches = _value_matches(text)

        if matches:
            if len(matches) > 1:
                add_issue(
                    parameter,
                    "ambiguous_value",
                    line,
                    "Multiple numbers were found on the label line; "
                    "value not assigned.",
                )
                used_lines.add(index)
                continue

            value = float(
                matches[0].group().replace(",", "")
            )
            add_reading(
                parameter, line, line, value,
                _unit_in_line(text, matches[0]), True,
            )
            used_lines.add(index)
            continue

        # Digits were present but only as a range, date, identifier or
        # the exponent of a unit such as (x10^3/uL).
        if extract_numbers(text) and not SCIENTIFIC_PATTERN.search(text):
            add_issue(
                parameter,
                "missing_value",
                line,
                "Only a reference range, date or identifier was found "
                "on the label line.",
            )
            used_lines.add(index)

    # PASS 2: label and value on separate OCR boxes in the same row.
    for index, line in enumerate(lines):
        if index in used_lines:
            continue

        text = str(line.get("text") or "")
        parameter = find_label(text)

        if parameter is None:
            continue

        label_box = _box(line.get("bounding_box"))

        if label_box is None:
            add_issue(
                parameter,
                "missing_coordinates",
                line,
                "Label has no bounding box, so it cannot be matched "
                "to a value.",
            )
            continue

        candidate, reason = _select_value(
            lines, index, label_box, line, columns, used_lines
        )

        if candidate is None:
            if reason == "ambiguous":
                add_issue(
                    parameter,
                    "ambiguous_value",
                    line,
                    "Multiple equally close values were found in the "
                    "same row; value not assigned.",
                )
            else:
                add_issue(
                    parameter,
                    "missing_value",
                    line,
                    "No matching value found in the same row.",
                )
            continue

        unit = candidate.get("unit")
        unit = unit or _find_unit_in_text(text)
        unit = unit or _find_row_unit(
            lines, label_box, line, parameter
        )

        add_reading(
            parameter,
            line,
            candidate["line"],
            candidate["value"],
            unit,
            False,
        )
        used_lines.add(candidate["index"])

    parameters = _finalise_readings(readings, issues, warnings)

    # Carry extractor warnings (page failures / blank pages) forward.
    for item in ocr_result.get("warnings") or []:
        if isinstance(item, dict):
            warning = dict(item)
            warning.setdefault("code", "extraction_warning")
            warning.setdefault("message", "OCR extraction warning.")
        else:  # pragma: no cover - defensive
            warning = {
                "code": "extraction_warning",
                "message": str(item),
            }

        if warning not in warnings:
            warnings.append(warning)

    if not lines:
        _warn(
            warnings,
            None,
            "no_text_extracted",
            "The document contained no extractable text.",
        )

    missing_parameters = [
        parameter
        for parameter in REQUIRED_PARAMETERS
        if parameter not in parameters
    ]

    for parameter in missing_parameters:
        _warn(
            warnings,
            parameter,
            "missing_parameter",
            f"{DISPLAY_NAMES[parameter]} was not found in the document.",
        )

    review_required = any(
        warning.get("code") in REVIEW_WARNING_CODES
        for warning in warnings
    )

    if not parameters:
        status = "failed"
    elif missing_parameters or review_required:
        status = "review_required"
    else:
        status = "success"

    source = {
        key: ocr_result[key]
        for key in ("file", "file_type", "total_pages", "total_lines")
        if ocr_result.get(key) is not None
    }

    return {
        "status": status,
        "parameters": parameters,
        "missing_parameters": missing_parameters,
        "review_required": review_required or status == "failed",
        "warnings": warnings,
        "issues": issues,
        "source": source,
        "message": (
            "OCR extraction is not a medical interpretation. "
            "Review and confirm all values before screening."
        ),
    }


if __name__ == "__main__":
    try:
        from ocr.extractor import extract_text
    except ImportError:
        from extractor import extract_text

    sample_path = "samples/sample.png"

    try:
        ocr_result = extract_text(sample_path)
        parsed_result = parse_cbc(ocr_result)

        print(json.dumps(parsed_result, indent=4))

        output_dir = Path("output")
        output_dir.mkdir(exist_ok=True)

        output_path = output_dir / "parsed_cbc.json"

        with open(output_path, "w", encoding="utf-8") as file:
            json.dump(parsed_result, file, indent=4)

        print(f"\nParsed output saved to: {output_path}")

    except FileNotFoundError as error:
        print(f"File error: {error}")
