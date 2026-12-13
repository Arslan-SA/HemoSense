import type {
  ClinicianCaseRecord,
  ConfirmedValues,
  OcrParameter,
  OcrResult,
  ParameterKey,
  PatientDetails,
  ScreeningResult,
  Severity,
} from "../types/ocr"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"

/**
 * Canned payloads used while the backend is being built.
 *
 * The OCR fixtures mirror real parsed samples (see `ocr/output/parsed_cbc.json`).
 * The screening fixture is a prototype preview aligned with `ml/src/screening.py`
 * and is always flagged `demo: true` until the FastAPI backend is connected.
 */

export type DemoPreset = "standard" | "microcytic" | "clean"

function parameter(
  value: number,
  unit: string | null,
  confidence: number | null,
  sourceText: string,
  flags: string[] = [],
): OcrParameter {
  return {
    value,
    unit,
    confidence,
    label_confidence: confidence,
    value_confidence: confidence,
    source_text: sourceText,
    page: 1,
    flags,
  }
}

export function mockOcrResult(
  fileName: string,
  preset: DemoPreset = "standard",
): OcrResult {
  if (preset === "microcytic") {
    return {
      status: "review_required",
      parameters: {
        haemoglobin: parameter(
          9.4,
          "g/dL",
          0.991,
          "Haemoglobin (Hb) 9.4 g/dL [L]",
        ),
        rbc: {
          status: "ambiguous",
          unit: null,
          confidence: null,
          page: 1,
          candidates: [
            parameter(4.12, "million/µL", 0.91, "RBC Count 4.12 million/µL", [
              "duplicate_label",
            ]),
            parameter(4.65, "million/µL", 0.72, "RBC (Corrected) 4.65 million/µL", [
              "duplicate_label",
            ]),
          ],
        },
        pcv: parameter(30.2, "%", 0.986, "Hct / PCV 30.2 %"),
        mcv: parameter(68.4, "fL", 0.76, "MCV 68.4 fL", ["low_confidence"]),
        mch: parameter(22.8, "pg", 0.984, "MCH 22.8 pg"),
        mchc: parameter(31.1, "g/dL", 0.979, "MCHC 31.1 g/dL"),
        rdw: parameter(17.4, "%", 0.992, "RDW-CV 17.4 %"),
        tlc: parameter(7400, "/cumm", 0.995, "Total WBC / TLC 7400 /cumm"),
        platelet_count: parameter(
          410000,
          "/cumm",
          0.994,
          "Platelet Count 410000 /cumm",
        ),
      },
      missing_parameters: [],
      review_required: true,
      warnings: [
        {
          code: "ambiguous_parameter",
          message: "Multiple RBC readings detected in report.",
          parameter: "rbc",
          page: 1,
        },
        {
          code: "low_confidence",
          message: "MCV was read with low confidence.",
          parameter: "mcv",
          page: 1,
        },
      ],
      issues: [],
      source: {
        file: fileName,
        file_type: fileName.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
        total_pages: 1,
        total_lines: 31,
      },
      message:
        "Extraction complete. Resolve duplicate RBC reading and confirm low-confidence MCV.",
    }
  }

  if (preset === "clean") {
    return {
      status: "success",
      parameters: {
        haemoglobin: parameter(13.8, "g/dL", 0.998, "Haemoglobin 13.8 g/dL"),
        rbc: parameter(4.7, "million/µL", 0.996, "RBC Count 4.70 million/µL"),
        pcv: parameter(41.4, "%", 0.997, "PCV 41.4 %"),
        mcv: parameter(88.1, "fL", 0.995, "MCV 88.1 fL"),
        mch: parameter(29.4, "pg", 0.997, "MCH 29.4 pg"),
        mchc: parameter(33.3, "g/dL", 0.996, "MCHC 33.3 g/dL"),
        rdw: parameter(12.8, "%", 0.994, "RDW-CV 12.8 %"),
        tlc: parameter(6200, "/cumm", 0.998, "TLC 6200 /cumm"),
        platelet_count: parameter(
          245000,
          "/cumm",
          0.999,
          "Platelet Count 245000 /cumm",
        ),
      },
      missing_parameters: [],
      review_required: false,
      warnings: [],
      issues: [],
      source: {
        file: fileName,
        file_type: fileName.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
        total_pages: 1,
        total_lines: 26,
      },
      message:
        "All 9 parameters extracted cleanly. Please confirm values before screening.",
    }
  }

  return {
    status: "review_required",
    parameters: {
      haemoglobin: parameter(
        15.0,
        "g/dL",
        0.9998,
        "Haemoglobin (Hb) 15.0 g/dL",
      ),
      rbc: parameter(5.0, null, 0.84, "RBC Count 5.0", ["unit_missing"]),
      pcv: parameter(40.0, "%", 0.9995, "PCV 40.0 %"),
      mcv: parameter(80.0, "fL", 0.62, "MCV 80.0 fL", ["low_confidence"]),
      mch: parameter(30.0, "pg", 0.9998, "MCH 30.0 pg"),
      mchc: parameter(37.5, "g/dL", 0.9996, "MCHC 37.5 g/dL"),
      rdw: parameter(12.0, "%", 0.9997, "RDW 12.0 %"),
      tlc: parameter(5000, "/cumm", 0.9999, "Total Leucocyte Count 5000 /cumm"),
      platelet_count: parameter(
        300000,
        "/cumm",
        0.9999,
        "Platelet Count 300000 /cumm",
      ),
    },
    missing_parameters: [],
    review_required: true,
    warnings: [
      {
        code: "unit_missing",
        message: "RBC count was read without a unit.",
        parameter: "rbc",
        page: 1,
      },
      {
        code: "low_confidence",
        message: "MCV was read with low confidence.",
        parameter: "mcv",
        page: 1,
      },
    ],
    issues: [],
    source: {
      file: fileName,
      file_type: fileName.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
      total_pages: 1,
      total_lines: 24,
    },
    message: "Extraction complete. Please review the highlighted values.",
  }
}

export function buildManualOcrResult(values: ConfirmedValues): OcrResult {
  const parameters: Partial<Record<ParameterKey, OcrParameter>> = {}
  for (const key of PARAMETER_KEYS) {
    const entry = values[key]
    parameters[key] = {
      value: entry.value,
      unit: entry.unit || PARAMETER_META[key].hint,
      confidence: 1,
      label_confidence: 1,
      value_confidence: 1,
      source_text: `Manual entry: ${entry.value} ${entry.unit}`,
      page: 1,
      flags: ["manual_entry"],
    }
  }
  return {
    status: "success",
    parameters,
    missing_parameters: [],
    review_required: false,
    warnings: [],
    issues: [],
    source: {
      file: "manual-entry.cbc",
      file_type: "manual",
      total_pages: 1,
      total_lines: 9,
    },
    message: "Manual CBC entry captured. Review and confirm values below.",
  }
}

function whoCutoffForPatient(patient: PatientDetails): {
  cutoff: number | null
  mildFloor: number
  note: string
} {
  if (patient.age < 5 || patient.age > 65) {
    return {
      cutoff: null,
      mildFloor: 11.0,
      note: "Outside the 5–65 year WHO 2024 table scope implemented in the prototype screening module; clinician review required.",
    }
  }
  if (patient.pregnant) {
    return {
      cutoff: null,
      mildFloor: 11.0,
      note: "Pregnancy-specific trimester cutoffs require direct clinical review in this prototype.",
    }
  }
  if (patient.age <= 11) {
    return {
      cutoff: 11.5,
      mildFloor: 11.0,
      note: "WHO 2024 cutoff for ages 5–11 years (11.5 g/dL).",
    }
  }
  if (patient.age <= 14) {
    return {
      cutoff: 12.0,
      mildFloor: 11.0,
      note: "WHO 2024 cutoff for ages 12–14 years (12.0 g/dL).",
    }
  }
  const base = patient.sex === "male" ? 13.0 : 12.0
  return {
    cutoff: base,
    mildFloor: 11.0,
    note: `WHO 2024 adult cutoff for ${patient.sex} (${base.toFixed(1)} g/dL).`,
  }
}

export function mockScreeningResult(
  values: ConfirmedValues,
  patient: PatientDetails,
): ScreeningResult {
  const hb = values.haemoglobin.value
  const mcv = values.mcv.value
  const rdw = values.rdw.value
  const mch = values.mch.value
  const rbc = values.rbc.value
  const pcv = values.pcv.value

  const { cutoff, mildFloor, note } = whoCutoffForPatient(patient)

  let severity: Severity = "not_evaluated"
  if (cutoff !== null) {
    if (hb >= cutoff) severity = "no_anaemia"
    else if (hb >= mildFloor) severity = "mild"
    else if (hb >= 8.0) severity = "moderate"
    else severity = "severe"
  }

  const expectedHbFromMch = (mch * rbc) / 10
  const consistencyGap = Math.abs(hb - expectedHbFromMch)
  const unusualMorphology =
    consistencyGap > 2.2 || mcv < 55 || mcv > 118 || rdw > 22 || hb < 4 || hb > 20

  const probability =
    cutoff === null
      ? 0.5
      : Number(
          Math.min(
            0.97,
            Math.max(0.04, 0.5 + (cutoff - hb) * 0.14 + (rdw - 13) * 0.03),
          ).toFixed(2),
        )

  const bandLow = Number(Math.max(0.01, probability - 0.07).toFixed(2))
  const bandHigh = Number(Math.min(0.99, probability + 0.07).toFixed(2))

  const morphologyLabel =
    severity === "no_anaemia"
      ? "Normocytic / non-anaemic CBC profile"
      : mcv < 80
        ? "Microcytic pattern (low MCV, elevated RDW signal)"
        : mcv > 100
          ? "Macrocytic pattern (elevated MCV signal)"
          : "Normocytic anaemia pattern"

  const clinicalFlags: string[] = []
  if (rdw > 14.5) clinicalFlags.push(`Elevated RDW (${rdw}%)`)
  if (mcv < 80) clinicalFlags.push(`Microcytosis (MCV ${mcv} fL)`)
  if (mcv > 100) clinicalFlags.push(`Macrocytosis (MCV ${mcv} fL)`)
  if (patient.altitude_m >= 1000) {
    clinicalFlags.push(
      `Altitude ${patient.altitude_m} m (WHO altitude adjustment context)`,
    )
  }
  if (patient.smoking === "current") {
    clinicalFlags.push("Current smoker (WHO Hb adjustment context)")
  }
  if (unusualMorphology) {
    clinicalFlags.push("Isolation Forest anomaly check: unusual index ratio")
  }

  return {
    status: "demo",
    severity,
    haemoglobin_g_dl: hb,
    reference_cutoff_g_dl: cutoff,
    message:
      "Prototype demo screening output (API disconnected). Combines transparent WHO 2024 rules with simulated ML pattern & SHAP inspection for clinician review.",
    demo: true,
    who_rule_note: note,
    ml_pattern: {
      label: morphologyLabel,
      probability,
      uncertainty_band: [bandLow, bandHigh],
      anomaly_status: unusualMorphology ? "unusual" : "normal",
      anomaly_reason: unusualMorphology
        ? `Check Hb (${hb}) against MCH×RBC/10 (${expectedHbFromMch.toFixed(1)}) or extreme indices.`
        : "Indices fall within expected physiological covariance.",
      model_name: "XGBoost + Isolation Forest (Demo Fixture)",
    },
    shap_contributions: (
      [
        {
          parameter: "mcv",
          label: "MCV",
          impact: Number(((85 - mcv) * 0.022).toFixed(3)),
          direction: mcv < 85 ? ("risk_up" as const) : ("risk_down" as const),
          value_display: `${mcv} fL`,
        },
        {
          parameter: "rdw",
          label: "RDW",
          impact: Number(((rdw - 13) * 0.065).toFixed(3)),
          direction: rdw > 13 ? ("risk_up" as const) : ("risk_down" as const),
          value_display: `${rdw} %`,
        },
        {
          parameter: "mchc",
          label: "MCHC",
          impact: Number(((33.5 - mchcOrZero(values)) * 0.04).toFixed(3)),
          direction:
            values.mchc.value < 33.5
              ? ("risk_up" as const)
              : ("risk_down" as const),
          value_display: `${values.mchc.value} g/dL`,
        },
        {
          parameter: "pcv",
          label: "PCV / Hct",
          impact: Number(((40 - pcv) * 0.018).toFixed(3)),
          direction: pcv < 40 ? ("risk_up" as const) : ("risk_down" as const),
          value_display: `${pcv} %`,
        },
        {
          parameter: "rbc",
          label: "RBC",
          impact: Number(((4.6 - rbc) * 0.11).toFixed(3)),
          direction: rbc < 4.6 ? ("risk_up" as const) : ("risk_down" as const),
          value_display: `${rbc} M/µL`,
        },
      ] as const
    )
      .slice()
      .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)),
    plain_language_summary:
      cutoff === null
        ? `Haemoglobin was recorded at ${hb} g/dL. Because this patient profile requires tailored clinical thresholds, a qualified clinician should interpret these CBC indices directly.`
        : severity === "no_anaemia"
          ? `Haemoglobin (${hb} g/dL) is at or above the WHO 2024 reference cutoff (${cutoff} g/dL) for this profile. Other red-cell indices (MCV ${mcv} fL, RDW ${rdw}%) are summarized for routine clinician review.`
          : `Haemoglobin (${hb} g/dL) falls below the WHO 2024 reference cutoff (${cutoff} g/dL), indicating ${severity} anaemia range with ${mcv < 80 ? "smaller-than-usual red blood cell size (microcytosis)" : "normocytic/macrocytic red-cell indices"}. Please review these findings with a qualified healthcare professional.`,
    clinical_flags: clinicalFlags,
  }
}

function mchcOrZero(values: ConfirmedValues): number {
  return values.mchc.value
}

export const SAMPLE_CLINICIAN_CASES: ClinicianCaseRecord[] = [
  {
    id: "HS-DEMO-041",
    label: "Prototype Case #041",
    timestamp: "Session sample · 14:20",
    sourceType: "sample",
    reviewStatus: "pending",
    patient: {
      age: 29,
      sex: "female",
      pregnant: false,
      smoking: "never",
      altitude_m: 120,
    },
    values: {
      haemoglobin: { value: 9.4, unit: "g/dL" },
      rbc: { value: 4.12, unit: "million/µL" },
      pcv: { value: 30.2, unit: "%" },
      mcv: { value: 68.4, unit: "fL" },
      mch: { value: 22.8, unit: "pg" },
      mchc: { value: 31.1, unit: "g/dL" },
      rdw: { value: 17.4, unit: "%" },
      tlc: { value: 7400, unit: "/cumm" },
      platelet_count: { value: 410000, unit: "/cumm" },
    },
    screening: mockScreeningResult(
      {
        haemoglobin: { value: 9.4, unit: "g/dL" },
        rbc: { value: 4.12, unit: "million/µL" },
        pcv: { value: 30.2, unit: "%" },
        mcv: { value: 68.4, unit: "fL" },
        mch: { value: 22.8, unit: "pg" },
        mchc: { value: 31.1, unit: "g/dL" },
        rdw: { value: 17.4, unit: "%" },
        tlc: { value: 7400, unit: "/cumm" },
        platelet_count: { value: 410000, unit: "/cumm" },
      },
      {
        age: 29,
        sex: "female",
        pregnant: false,
        smoking: "never",
        altitude_m: 120,
      },
    ),
    notes: "Microcytic hypochromic profile flagged for ferritin / iron panel correlation.",
    history: [
      { date: "T-90d", hb: 11.4, mcv: 76.2 },
      { date: "T-45d", hb: 10.3, mcv: 71.8 },
      { date: "Current", hb: 9.4, mcv: 68.4 },
    ],
  },
  {
    id: "HS-DEMO-039",
    label: "Prototype Case #039",
    timestamp: "Session sample · 11:05",
    sourceType: "sample",
    reviewStatus: "reviewed",
    patient: {
      age: 42,
      sex: "male",
      pregnant: false,
      smoking: "former",
      altitude_m: 1850,
    },
    values: {
      haemoglobin: { value: 15.0, unit: "g/dL" },
      rbc: { value: 5.0, unit: "million/µL" },
      pcv: { value: 40.0, unit: "%" },
      mcv: { value: 80.0, unit: "fL" },
      mch: { value: 30.0, unit: "pg" },
      mchc: { value: 37.5, unit: "g/dL" },
      rdw: { value: 12.0, unit: "%" },
      tlc: { value: 5000, unit: "/cumm" },
      platelet_count: { value: 300000, unit: "/cumm" },
    },
    screening: mockScreeningResult(
      {
        haemoglobin: { value: 15.0, unit: "g/dL" },
        rbc: { value: 5.0, unit: "million/µL" },
        pcv: { value: 40.0, unit: "%" },
        mcv: { value: 80.0, unit: "fL" },
        mch: { value: 30.0, unit: "pg" },
        mchc: { value: 37.5, unit: "g/dL" },
        rdw: { value: 12.0, unit: "%" },
        tlc: { value: 5000, unit: "/cumm" },
        platelet_count: { value: 300000, unit: "/cumm" },
      },
      {
        age: 42,
        sex: "male",
        pregnant: false,
        smoking: "former",
        altitude_m: 1850,
      },
    ),
    notes: "Within normal range. Altitude residence (1,850 m) documented.",
    history: [
      { date: "T-90d", hb: 14.6, mcv: 81.0 },
      { date: "T-45d", hb: 14.8, mcv: 80.5 },
      { date: "Current", hb: 15.0, mcv: 80.0 },
    ],
  },
  {
    id: "HS-DEMO-034",
    label: "Prototype Case #034",
    timestamp: "Session sample · 09:40",
    sourceType: "sample",
    reviewStatus: "pending",
    patient: {
      age: 54,
      sex: "male",
      pregnant: false,
      smoking: "current",
      altitude_m: 300,
    },
    values: {
      haemoglobin: { value: 7.4, unit: "g/dL" },
      rbc: { value: 3.1, unit: "million/µL" },
      pcv: { value: 23.8, unit: "%" },
      mcv: { value: 76.8, unit: "fL" },
      mch: { value: 23.9, unit: "pg" },
      mchc: { value: 31.1, unit: "g/dL" },
      rdw: { value: 19.6, unit: "%" },
      tlc: { value: 8900, unit: "/cumm" },
      platelet_count: { value: 380000, unit: "/cumm" },
    },
    screening: mockScreeningResult(
      {
        haemoglobin: { value: 7.4, unit: "g/dL" },
        rbc: { value: 3.1, unit: "million/µL" },
        pcv: { value: 23.8, unit: "%" },
        mcv: { value: 76.8, unit: "fL" },
        mch: { value: 23.9, unit: "pg" },
        mchc: { value: 31.1, unit: "g/dL" },
        rdw: { value: 19.6, unit: "%" },
        tlc: { value: 8900, unit: "/cumm" },
        platelet_count: { value: 380000, unit: "/cumm" },
      },
      {
        age: 54,
        sex: "male",
        pregnant: false,
        smoking: "current",
        altitude_m: 300,
      },
    ),
    notes: "Severe Hb threshold (<8.0 g/dL) — urgent clinician escalation.",
    history: [
      { date: "T-90d", hb: 9.8, mcv: 80.1 },
      { date: "T-45d", hb: 8.5, mcv: 78.0 },
      { date: "Current", hb: 7.4, mcv: 76.8 },
    ],
  },
]
