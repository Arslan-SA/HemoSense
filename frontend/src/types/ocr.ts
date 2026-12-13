/**
 * Types mirroring the OCR contract documented in `ocr/README.md`.
 * Keep this file as the single source of truth for the backend payload shape.
 */

export const PARAMETER_KEYS = [
  "haemoglobin",
  "rbc",
  "pcv",
  "mcv",
  "mch",
  "mchc",
  "rdw",
  "tlc",
  "platelet_count",
] as const

export type ParameterKey = (typeof PARAMETER_KEYS)[number]

export interface ParameterMeta {
  label: string
  short: string
  hint: string
}

export const PARAMETER_META: Record<ParameterKey, ParameterMeta> = {
  haemoglobin: { label: "Haemoglobin", short: "Hb", hint: "g/dL" },
  rbc: { label: "Red blood cells", short: "RBC", hint: "million/µL" },
  pcv: { label: "Packed cell volume", short: "PCV", hint: "%" },
  mcv: { label: "Mean corpuscular volume", short: "MCV", hint: "fL" },
  mch: { label: "Mean corpuscular haemoglobin", short: "MCH", hint: "pg" },
  mchc: {
    label: "Mean corpuscular haemoglobin concentration",
    short: "MCHC",
    hint: "g/dL",
  },
  rdw: { label: "Red cell distribution width", short: "RDW", hint: "%" },
  tlc: { label: "Total leucocyte count", short: "TLC", hint: "/cumm" },
  platelet_count: {
    label: "Platelet count",
    short: "Platelets",
    hint: "/cumm",
  },
}

export interface OcrParameter {
  value: number
  unit: string | null
  confidence: number | null
  label_confidence?: number | null
  value_confidence?: number | null
  source_text: string
  page: number
  flags: string[]
}

export interface AmbiguousParameter {
  status: "ambiguous"
  candidates: OcrParameter[]
  unit: null
  confidence: null
  page: number
}

export type ParsedParameter = OcrParameter | AmbiguousParameter

export interface OcrWarning {
  code: string
  message: string
  parameter?: string
  page?: number
}

export interface OcrIssue {
  parameter: string
  type: string
  source_text?: string
  message?: string
}

export interface OcrSource {
  file?: string
  file_type?: string
  total_pages?: number
  total_lines?: number
}

export interface OcrResult {
  status: "success" | "review_required" | "failed" | "error"
  parameters: Partial<Record<ParameterKey, ParsedParameter>>
  missing_parameters: ParameterKey[]
  review_required: boolean
  warnings: OcrWarning[]
  issues: OcrIssue[]
  source: OcrSource
  message: string
}

export interface ConfirmedValue {
  value: number
  unit: string
}

export type ConfirmedValues = Record<ParameterKey, ConfirmedValue>

export type Sex = "male" | "female"
export type SmokingStatus = "never" | "former" | "current"

export interface PatientDetails {
  age: number
  sex: Sex
  pregnant: boolean
  smoking: SmokingStatus
  altitude_m: number
}

export type Severity =
  | "no_anaemia"
  | "mild"
  | "moderate"
  | "severe"
  | "not_evaluated"

export interface ScreeningResult {
  status: "screening_complete" | "demo"
  severity: Severity
  haemoglobin_g_dl: number
  reference_cutoff_g_dl: number | null
  message: string
  demo?: boolean
}

export function isAmbiguous(
  parameter: ParsedParameter,
): parameter is AmbiguousParameter {
  return (
    "status" in parameter &&
    parameter.status === "ambiguous" &&
    Array.isArray(parameter.candidates)
  )
}

export const FLAG_LABELS: Record<string, string> = {
  low_confidence: "Low confidence",
  unit_missing: "Unit missing",
  confidence_missing: "No confidence score",
  unexpected_unit: "Unexpected unit",
  suspicious_value: "Check value",
  duplicate_label: "Repeated label",
  manual_entry: "Entered manually",
}

export const WARNING_LABELS: Record<string, string> = {
  low_confidence: "Some values were read with low confidence.",
  unit_missing: "A unit could not be read and needs confirming.",
  missing_parameter: "Some parameters were not found in the report.",
  ambiguous_parameter: "A parameter appears more than once.",
  confidence_missing: "A confidence score was unavailable.",
  unexpected_unit: "An unexpected unit was read.",
  suspicious_value: "A value looks unusual — please check it.",
}
