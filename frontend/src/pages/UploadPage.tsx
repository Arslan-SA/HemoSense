import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  FileUp,
  Keyboard,
  Loader2,
  Lock,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import HudFrame from "../components/HudFrame"
import UploadDropzone from "../components/UploadDropzone"
import { useReport } from "../context/useReport"
import { extractReport, isMockMode } from "../lib/api"
import { fileExtension } from "../lib/format"
import { buildManualOcrResult, type DemoPreset } from "../lib/mock"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"
import type { ConfirmedValues, ParameterKey } from "../types/ocr"

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPTED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".pdf"])

const STEPS = [
  {
    code: "01",
    icon: ScanLine,
    title: "Read or enter report",
    text: "Upload a PNG/JPG/PDF for PaddleOCR extraction, or enter the nine CBC values directly.",
  },
  {
    code: "02",
    icon: ClipboardCheck,
    title: "Confirm every value",
    text: "Verify numbers, units, and low-confidence or ambiguous readings before screening.",
  },
  {
    code: "03",
    icon: ShieldCheck,
    title: "Add patient context",
    text: "Age, sex, pregnancy, smoking status, and altitude inform WHO 2024 cutoffs.",
  },
  {
    code: "04",
    icon: Sparkles,
    title: "Unified screening",
    text: "Review WHO rules, ML pattern uncertainty, SHAP drivers, and clinician notes.",
  },
]

const DEMO_PRESETS: Array<{
  id: DemoPreset
  label: string
  hint: string
}> = [
  {
    id: "standard",
    label: "Standard OCR Review",
    hint: "Missing RBC unit + low-confidence MCV",
  },
  {
    id: "microcytic",
    label: "Microcytic Anaemia",
    hint: "Hb 9.4 g/dL, MCV 68.4, duplicate RBC",
  },
  {
    id: "clean",
    label: "Clean Auto-Read",
    hint: "All 9 indices at >99% confidence",
  },
]

const MANUAL_DEFAULTS: Record<ParameterKey, { value: string; unit: string }> = {
  haemoglobin: { value: "", unit: "g/dL" },
  rbc: { value: "", unit: "million/µL" },
  pcv: { value: "", unit: "%" },
  mcv: { value: "", unit: "fL" },
  mch: { value: "", unit: "pg" },
  mchc: { value: "", unit: "g/dL" },
  rdw: { value: "", unit: "%" },
  tlc: { value: "", unit: "/cumm" },
  platelet_count: { value: "", unit: "/cumm" },
}

const SAMPLE_MANUAL_VALUES: Record<ParameterKey, string> = {
  haemoglobin: "11.2",
  rbc: "4.35",
  pcv: "34.8",
  mcv: "78.0",
  mch: "25.7",
  mchc: "32.2",
  rdw: "15.4",
  tlc: "6800",
  platelet_count: "265000",
}

function validateFile(file: File): string | null {
  if (!ACCEPTED_EXTENSIONS.has(fileExtension(file.name))) {
    return "Choose a PNG, JPG, or PDF file."
  }
  if (file.size > MAX_BYTES) {
    return "That file is larger than 20 MB. Please upload a smaller report."
  }
  if (file.size === 0) {
    return "That file is empty. Choose a different report."
  }
  return null
}

export default function UploadPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { setOcrResult, setConfirmedValues } = useReport()

  const mode: "upload" | "manual" =
    searchParams.get("mode") === "manual" ? "manual" : "upload"

  const [file, setFile] = useState<File | null>(null)
  const [preset, setPreset] = useState<DemoPreset>("standard")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const [manualRows, setManualRows] = useState(MANUAL_DEFAULTS)
  const [manualErrors, setManualErrors] = useState<
    Partial<Record<ParameterKey, string>>
  >({})
  const [manualFormError, setManualFormError] = useState<string | null>(null)

  function switchMode(next: "upload" | "manual") {
    setError(null)
    setManualFormError(null)
    if (next === "manual") {
      setSearchParams({ mode: "manual" }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  function handleFile(next: File | null) {
    setError(null)
    if (!next) {
      setFile(null)
      return
    }
    const problem = validateFile(next)
    if (problem) {
      setFile(null)
      setError(problem)
      return
    }
    setFile(next)
  }

  async function processUpload(next: File | null, chosenPreset: DemoPreset) {
    if (!next || loading) return
    const problem = validateFile(next)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setLoading(true)
    try {
      const result = await extractReport(next, chosenPreset)
      if (result.status === "failed" || result.status === "error") {
        setError(result.message || "The report could not be read.")
        return
      }
      setOcrResult(result)
      navigate("/review")
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The report could not be processed. Please try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Partial<Record<ParameterKey, string>> = {}
    const parsed = {} as ConfirmedValues

    for (const key of PARAMETER_KEYS) {
      const row = manualRows[key]
      const numeric = Number(row.value.trim())
      if (!row.value.trim()) {
        nextErrors[key] = "Required"
      } else if (!Number.isFinite(numeric) || numeric <= 0) {
        nextErrors[key] = "Positive number"
      } else if (!row.unit.trim()) {
        nextErrors[key] = "Unit required"
      } else {
        parsed[key] = { value: numeric, unit: row.unit.trim() }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setManualErrors(nextErrors)
      setManualFormError(
        "Complete all nine CBC measurements and units before continuing.",
      )
      return
    }

    setManualErrors({})
    setManualFormError(null)
    const manualOcr = buildManualOcrResult(parsed)
    setOcrResult(manualOcr)
    setConfirmedValues(parsed)
    navigate("/patient")
  }

  function fillManualSample() {
    setManualErrors({})
    setManualFormError(null)
    setManualRows((prev) => {
      const next = { ...prev }
      for (const key of PARAMETER_KEYS) {
        next[key] = {
          value: SAMPLE_MANUAL_VALUES[key],
          unit: prev[key].unit || PARAMETER_META[key].hint,
        }
      }
      return next
    })
  }

  return (
    <div>
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-2 border border-[rgba(255,77,0,0.4)] bg-[rgba(255,77,0,0.1)] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#ff8a3d] uppercase">
          Step 01 // Report Ingestion
        </span>
        <h1 className="mt-4 text-3xl font-normal tracking-[-0.035em] text-balance text-[#e6e6e6] sm:text-5xl">
          Turn a CBC report into reviewable values.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-pretty text-[#c4c4c4] sm:text-base">
          Choose an input path below: upload a laboratory report (PNG, JPG, PDF)
          for PaddleOCR extraction, or type all nine CBC parameters manually.
        </p>
      </div>

      {/* Input Path Switcher */}
      <div
        role="tablist"
        aria-label="CBC input method"
        className="mt-7 inline-flex border border-[rgba(230,230,230,0.14)] bg-[#09090b] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "upload"}
          onClick={() => switchMode("upload")}
          className={`inline-flex items-center gap-2 px-4 py-2 font-mono text-xs font-semibold tracking-wider uppercase transition ${
            mode === "upload"
              ? "bg-[rgba(255,77,0,0.16)] text-[#fff1e2] shadow-[inset_0_0_0_1px_rgba(255,77,0,0.5)]"
              : "text-[#8a8a8e] hover:text-[#e6e6e6]"
          }`}
        >
          <FileUp size={14} aria-hidden="true" />
          Upload Report (OCR)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          onClick={() => switchMode("manual")}
          className={`inline-flex items-center gap-2 px-4 py-2 font-mono text-xs font-semibold tracking-wider uppercase transition ${
            mode === "manual"
              ? "bg-[rgba(255,77,0,0.16)] text-[#fff1e2] shadow-[inset_0_0_0_1px_rgba(255,77,0,0.5)]"
              : "text-[#8a8a8e] hover:text-[#e6e6e6]"
          }`}
        >
          <Keyboard size={14} aria-hidden="true" />
          Manual Entry
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.95fr]">
        {mode === "upload" ? (
          <HudFrame solid className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(230,230,230,0.08)] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#e6e6e6]">
                  Upload laboratory report
                </h2>
                <p className="mt-0.5 font-mono text-xs text-[#8a8a8e]">
                  Single-page image or multi-page PDF (up to 20 pages)
                </p>
              </div>
              <span className="hidden border border-[rgba(230,230,230,0.14)] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] font-medium text-[#c4c4c4] sm:inline">
                MAX 20 MB
              </span>
            </div>

            <div className="mt-5">
              <UploadDropzone
                file={file}
                onFile={handleFile}
                disabled={loading}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 border border-[rgba(255,77,0,0.5)] bg-[rgba(255,77,0,0.12)] p-3.5 text-sm text-[#ffd5c2]"
              >
                <AlertTriangle
                  size={17}
                  className="mt-0.5 shrink-0 text-[#ff4d00]"
                  aria-hidden="true"
                />
                <p>{error}</p>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="ember-btn-wrap flex-1">
                <span className="ember-btn-glow" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => processUpload(file, preset)}
                  disabled={!file || loading}
                  className="ember-btn w-full px-5 py-3 font-mono text-xs font-semibold tracking-wider uppercase"
                >
                  {loading ? (
                    <>
                      <Loader2
                        size={15}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Extracting values…
                    </>
                  ) : (
                    <>
                      Extract CBC values
                      <ArrowRight size={15} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {isMockMode && (
              <div className="mt-6 border-t border-[rgba(230,230,230,0.08)] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-[#8a8a8e] uppercase">
                    Demo report presets (mock OCR)
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      processUpload(
                        new File(["demo"], `sample-${preset}-cbc.png`, {
                          type: "image/png",
                        }),
                        preset,
                      )
                    }
                    className="arcade-metal inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase disabled:opacity-50"
                  >
                    <Sparkles
                      size={13}
                      className="text-[#ff8a3d]"
                      aria-hidden="true"
                    />
                    Load selected demo
                  </button>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {DEMO_PRESETS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreset(item.id)}
                      className={`border p-3 text-left transition ${
                        preset === item.id
                          ? "border-[rgba(255,77,0,0.6)] bg-[rgba(255,77,0,0.1)]"
                          : "border-[rgba(230,230,230,0.1)] bg-black/40 hover:border-[rgba(230,230,230,0.24)]"
                      }`}
                    >
                      <span className="block font-mono text-xs font-semibold text-[#e6e6e6]">
                        {item.label}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#8a8a8e]">
                        {item.hint}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-5 flex items-start gap-2 font-mono text-[11px] text-[#8a8a8e]">
              <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Files are sent for extraction only. Report data remains in memory
              for the current session.
            </p>
          </HudFrame>
        ) : (
          <HudFrame solid className="p-5 sm:p-6">
            <form onSubmit={handleManualSubmit} noValidate>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(230,230,230,0.08)] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#e6e6e6]">
                    Manual CBC entry
                  </h2>
                  <p className="mt-0.5 font-mono text-xs text-[#8a8a8e]">
                    Enter all nine parameters directly from your lab sheet
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillManualSample}
                  className="arcade-metal px-3 py-1.5 font-mono text-[11px] font-semibold uppercase"
                >
                  Fill sample values
                </button>
              </div>

              <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                {PARAMETER_KEYS.map((key) => {
                  const meta = PARAMETER_META[key]
                  const row = manualRows[key]
                  const err = manualErrors[key]
                  const valueId = `manual-val-${key}`
                  const unitId = `manual-unit-${key}`
                  return (
                    <div
                      key={key}
                      className={`border p-3.5 ${
                        err
                          ? "border-[rgba(255,77,0,0.55)] bg-[rgba(255,77,0,0.06)]"
                          : "border-[rgba(230,230,230,0.1)] bg-black/50"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <label
                          htmlFor={valueId}
                          className="text-xs font-semibold text-[#e6e6e6]"
                        >
                          {meta.label}
                        </label>
                        <span className="font-mono text-[10px] font-semibold text-[#ff8a3d]">
                          {meta.short}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-[#8a8a8e]">
                        Ref: {meta.referenceHint}
                      </p>

                      <div className="mt-2.5 grid grid-cols-[1.2fr_0.9fr] gap-2">
                        <div>
                          <input
                            id={valueId}
                            name={valueId}
                            type="text"
                            inputMode="decimal"
                            placeholder="Value"
                            aria-invalid={Boolean(err)}
                            value={row.value}
                            onChange={(event) => {
                              setManualRows((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], value: event.target.value },
                              }))
                              setManualFormError(null)
                              setManualErrors((prev) => {
                                if (!prev[key]) return prev
                                const next = { ...prev }
                                delete next[key]
                                return next
                              })
                            }}
                            className="w-full border border-[rgba(230,230,230,0.18)] bg-[#09090b] px-2.5 py-2 font-mono text-sm text-[#e6e6e6] tabular-nums placeholder:text-[#66666c] focus:border-[#ff4d00] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor={unitId} className="sr-only">
                            {meta.label} unit
                          </label>
                          <input
                            id={unitId}
                            name={unitId}
                            type="text"
                            list={`units-${key}`}
                            value={row.unit}
                            onChange={(event) => {
                              setManualRows((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], unit: event.target.value },
                              }))
                              setManualFormError(null)
                            }}
                            className="w-full border border-[rgba(230,230,230,0.18)] bg-[#09090b] px-2.5 py-2 font-mono text-xs text-[#c4c4c4] focus:border-[#ff4d00] focus:outline-none"
                          />
                          <datalist id={`units-${key}`}>
                            {meta.unitOptions.map((u) => (
                              <option key={u} value={u} />
                            ))}
                          </datalist>
                        </div>
                      </div>
                      {err && (
                        <p className="mt-1.5 font-mono text-[11px] font-medium text-[#ff8a3d]">
                          {err}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              {manualFormError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 border border-[rgba(255,77,0,0.5)] bg-[rgba(255,77,0,0.12)] p-3.5 text-sm text-[#ffd5c2]"
                >
                  <AlertTriangle
                    size={17}
                    className="mt-0.5 shrink-0 text-[#ff4d00]"
                    aria-hidden="true"
                  />
                  <p>{manualFormError}</p>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(230,230,230,0.08)] pt-4">
                <span className="font-mono text-[11px] text-[#8a8a8e]">
                  Tagged as <strong className="text-[#7dd6a2]">manual_entry</strong>
                </span>
                <div className="ember-btn-wrap">
                  <span className="ember-btn-glow" aria-hidden="true" />
                  <button
                    type="submit"
                    className="ember-btn px-5 py-3 font-mono text-xs font-semibold tracking-wider uppercase"
                  >
                    Continue to patient context
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>
          </HudFrame>
        )}

        <aside className="space-y-5">
          <HudFrame solid className="p-5 sm:p-6">
            <h2 className="font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
              Pipeline Sequence
            </h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map((step) => {
                const Icon = step.icon
                return (
                  <li key={step.title} className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-[rgba(230,230,230,0.14)] bg-white/[0.03] text-[#ff8a3d]">
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#e6e6e6]">
                        <span className="mr-1.5 font-mono text-xs text-[#8a8a8e]">
                          {step.code}
                        </span>
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#8a8a8e]">
                        {step.text}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </HudFrame>

          <HudFrame className="border-[rgba(255,77,0,0.3)] bg-[rgba(255,77,0,0.06)] p-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={18}
                className="mt-0.5 shrink-0 text-[#ff8a3d]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#e6e6e6]">
                  Verified OCR gate
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#c4c4c4]">
                  OCR never fills missing values or invents units. Every
                  extracted parameter is presented for explicit confirmation
                  before screening runs.
                </p>
              </div>
            </div>
          </HudFrame>
        </aside>
      </div>
    </div>
  )
}
