import type {
  OcrParameter,
  OcrResult,
  PatientDetails,
  ConfirmedValues,
  ScreeningResult,
} from "../types/ocr"

/**
 * Canned payloads used while the backend is being built.
 *
 * The OCR fixture mirrors a real parsed sample (see `ocr/output/parsed_cbc.json`).
 * The screening fixture is *not* a clinical rule: it is a static sample so the
 * result screen can be exercised. Replace both by setting VITE_USE_MOCK=false
 * once the API is available.
 */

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

export function mockOcrResult(fileName: string): OcrResult {
  return {
    status: "review_required",
    parameters: {
      haemoglobin: parameter(15.0, "g/dL", 0.9998, "Haemoglobin (Hb) 15.0 g/dL"),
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

export function mockScreeningResult(
  values: ConfirmedValues,
  _patient: PatientDetails,
): ScreeningResult {
  return {
    status: "demo",
    severity: "no_anaemia",
    haemoglobin_g_dl: values.haemoglobin.value,
    reference_cutoff_g_dl: 13,
    message:
      "Sample screening output. The screening service is not connected in this build, so these values are demo data.",
    demo: true,
  }
}
