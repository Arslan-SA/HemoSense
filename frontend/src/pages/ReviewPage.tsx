import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
} from "lucide-react"
import { useRef, useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import ConfidenceBadge from "../components/ConfidenceBadge"
import FlagChips from "../components/FlagChips"
import HudFrame from "../components/HudFrame"
import { useReport } from "../context/useReport"
import { formatNumber } from "../lib/format"
import {
  isAmbiguous,
  PARAMETER_KEYS,
  PARAMETER_META,
  WARNING_LABELS,
} from "../types/ocr"
import type {
  ConfirmedValues,
  OcrResult,
  ParameterKey,
  ParsedParameter,
} from "../types/ocr"

interface RowState {
  value: string
  unit: string
  candidateIndex: number | null
}

function buildRows(result: OcrResult): Record<ParameterKey, RowState> {
  const rows = {} as Record<ParameterKey, RowState>

  for (const key of PARAMETER_KEYS) {
    const parameter = result.parameters[key]
    if (!parameter) {
      rows[key] = { value: "", unit: "", candidateIndex: null }
      continue
    }

    if (isAmbiguous(parameter)) {
      const first = parameter.candidates[0]
      rows[key] = {
        value: first ? String(first.value) : "",
        unit: first?.unit ?? "",
        candidateIndex: first ? 0 : null,
      }
      continue
    }

    rows[key] = {
      value: String(parameter.value),
      unit: parameter.unit ?? "",
      candidateIndex: null,
    }
  }

  return rows
}

function fieldClass(hasError: boolean): string {
  return `w-full border bg-[#09090b] px-2.5 py-2 font-mono text-sm text-[#e6e6e6] tabular-nums outline-none transition focus:ring-2 focus:ring-[#ff4d00]/30 ${
    hasError
      ? "border-[#ff4d00] focus:border-[#ff8a3d]"
      : "border-[rgba(230,230,230,0.18)] focus:border-[#ff4d00]"
  }`
}

function parameterDetail(parameter: ParsedParameter | undefined): {
  confidence: number | null
  flags: string[]
  page: number | null
  source: string | null
} {
  if (!parameter) {
    return { confidence: null, flags: [], page: null, source: null }
  }
  if (isAmbiguous(parameter)) {
    return {
      confidence: null,
      flags: ["duplicate_label"],
      page: parameter.page,
      source: parameter.candidates.map((item) => item.source_text).join(" · "),
    }
  }
  return {
    confidence: parameter.confidence,
    flags: parameter.flags,
    page: parameter.page,
    source: parameter.source_text,
  }
}

export default function ReviewPage() {
  const { ocrResult } = useReport()

  if (!ocrResult) {
    return <Navigate to="/app" replace />
  }

  return <ReviewForm result={ocrResult} />
}

function ReviewForm({ result }: { result: OcrResult }) {
  const navigate = useNavigate()
  const { setConfirmedValues } = useReport()
  const [rows, setRows] = useState<Record<ParameterKey, RowState>>(() =>
    buildRows(result),
  )
  const [errors, setErrors] = useState<Partial<Record<ParameterKey, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const errorAlertRef = useRef<HTMLDivElement>(null)

  const foundCount = PARAMETER_KEYS.length - result.missing_parameters.length

  function validateRow(row: RowState): string | null {
    const raw = row.value.trim()
    const numeric = Number(raw)
    if (!raw) return "Enter a value"
    if (!Number.isFinite(numeric) || numeric <= 0) return "Enter a positive number"
    if (!row.unit.trim()) return "Enter a unit"
    return null
  }

  function updateRow(key: ParameterKey, patch: Partial<RowState>) {
    setRows((previous) => ({
      ...previous,
      [key]: { ...previous[key], ...patch },
    }))
    setFormError(null)
    setErrors((previous) => {
      if (!previous[key]) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  function handleBlur(key: ParameterKey) {
    const rowError = validateRow(rows[key])
    if (!rowError) return
    setErrors((previous) => ({ ...previous, [key]: rowError }))
  }

  function confirm() {
    const nextErrors: Partial<Record<ParameterKey, string>> = {}

    for (const key of PARAMETER_KEYS) {
      const problem = validateRow(rows[key])
      if (problem) {
        nextErrors[key] = problem
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError(
        "Please fix the highlighted parameters before continuing.",
      )
      window.requestAnimationFrame(() => {
        errorAlertRef.current?.focus()
      })
      return
    }

    const confirmed = {} as ConfirmedValues
    for (const key of PARAMETER_KEYS) {
      confirmed[key] = {
        value: Number(rows[key].value),
        unit: rows[key].unit.trim(),
      }
    }

    setFormError(null)
    setConfirmedValues(confirmed)
    navigate("/patient")
  }

  return (
    <div>
      <Link
        to="/app"
        className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-wider text-[#8a8a8e] uppercase transition hover:text-[#e6e6e6]"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Upload a different report
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl">
          Review extracted values
        </h1>
        <span
          className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider ${
            result.review_required
              ? "border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]"
              : "border-[rgba(125,214,162,0.38)] bg-[rgba(125,214,162,0.09)] text-[#7dd6a2]"
          }`}
        >
          {result.review_required ? (
            <AlertTriangle size={12} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={12} aria-hidden="true" />
          )}
          {result.review_required ? "Needs review" : "Auto-read"}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-sm text-[#c4c4c4]">
        Compare every number and unit against your original CBC sheet. All
        fields are editable; highlighted rows require attention before
        screening.
      </p>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-[#8a8a8e]">
        <span className="font-semibold text-[#e6e6e6]">
          SOURCE: {result.source.file ?? "Uploaded report"}
        </span>
        <span>
          EXTRACTED: {foundCount} / {PARAMETER_KEYS.length} INDICES
        </span>
        {result.source.total_pages ? (
          <span>
            PAGES: {result.source.total_pages}
          </span>
        ) : null}
      </div>

      {result.warnings.length > 0 && (
        <HudFrame className="mt-5 border-[rgba(251,191,36,0.35)] bg-[rgba(251,191,36,0.07)] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-[#fbbf24]"
              aria-hidden="true"
            />
            <div>
              <p className="font-mono text-xs font-semibold tracking-wider text-[#fbbf24] uppercase">
                OCR Flags Requiring Confirmation
              </p>
              <ul className="mt-2 space-y-1 text-sm text-[#e6e6e6]">
                {result.warnings.map((warning, index) => (
                  <li key={`${warning.code}-${warning.parameter ?? index}`}>
                    {WARNING_LABELS[warning.code] ?? warning.message}
                    {warning.parameter ? (
                      <span className="font-mono text-xs text-[#fbbf24]">
                        {" "}
                        [
                        {PARAMETER_META[
                          warning.parameter as ParameterKey
                        ]?.short ?? warning.parameter}
                        ]
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </HudFrame>
      )}

      <HudFrame solid className="mt-5 overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="cbc-review-caption"
          className="hs-table-wrapper focus:outline-none"
        >
          <table className="hs-cbc-table text-left text-sm">
            <caption id="cbc-review-caption" className="sr-only">
              Extracted Complete Blood Count parameters for user review and
              confirmation
            </caption>
            <thead className="border-b border-[rgba(230,230,230,0.1)] bg-[#0c0c0f] font-mono text-[11px] font-semibold tracking-wider text-[#8a8a8e] uppercase">
              <tr>
                <th scope="col" className="px-4 py-3.5">
                  Parameter
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Value
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Unit
                </th>
                <th scope="col" className="px-4 py-3.5">
                  OCR Confidence
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(230,230,230,0.07)]">
              {PARAMETER_KEYS.map((key) => {
                const meta = PARAMETER_META[key]
                const parameter = result.parameters[key]
                const ambiguous =
                  parameter && isAmbiguous(parameter) ? parameter : null
                const missing = !parameter
                const detail = parameterDetail(parameter)
                const rowError = errors[key]
                const errorId = `error-${key}`
                const needsAttention =
                  missing ||
                  Boolean(ambiguous) ||
                  detail.flags.some((f) => f !== "manual_entry") ||
                  Boolean(rowError)

                return (
                  <tr
                    key={key}
                    className={
                      rowError
                        ? "bg-[rgba(255,77,0,0.07)]"
                        : needsAttention
                          ? "bg-[rgba(251,191,36,0.035)]"
                          : "hover:bg-white/[0.02]"
                    }
                  >
                    <th scope="row" className="px-4 py-4 text-left align-top font-normal">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold text-[#e6e6e6]">
                          {meta.label}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#ff8a3d]">
                          {meta.short}
                        </span>
                        <span className="font-mono text-[10px] text-[#8a8a8e]">
                          ({meta.referenceHint})
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {missing && (
                          <span className="inline-flex items-center border border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#fbbf24]">
                            Not detected — enter manually
                          </span>
                        )}
                        {ambiguous && (
                          <span className="inline-flex items-center border border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#fbbf24]">
                            Multiple readings
                          </span>
                        )}
                        <FlagChips flags={detail.flags} />
                      </div>

                      {detail.source && (
                        <p
                          className="mt-1.5 max-w-[300px] truncate font-mono text-[11px] text-[#8a8a8e]"
                          title={detail.source}
                        >
                          RAW: “{detail.source}”
                          {detail.page !== null ? ` · p.${detail.page}` : ""}
                        </p>
                      )}
                    </th>

                    <td data-label="Value" className="px-4 py-4 align-top">
                      {ambiguous ? (
                        <select
                          aria-label={`${meta.label} reading`}
                          aria-invalid={Boolean(rowError)}
                          aria-describedby={rowError ? errorId : undefined}
                          value={rows[key].candidateIndex ?? 0}
                          onChange={(event) => {
                            const index = Number(event.target.value)
                            const candidate = ambiguous.candidates[index]
                            updateRow(key, {
                              value: candidate ? String(candidate.value) : "",
                              unit: candidate?.unit ?? "",
                              candidateIndex: index,
                            })
                          }}
                          className={fieldClass(Boolean(rowError))}
                        >
                          {ambiguous.candidates.map((candidate, index) => (
                            <option key={index} value={index}>
                              {formatNumber(candidate.value)}{" "}
                              {candidate.unit ?? "(no unit)"}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${meta.label} value`}
                          aria-invalid={Boolean(rowError)}
                          aria-describedby={rowError ? errorId : undefined}
                          value={rows[key].value}
                          onBlur={() => handleBlur(key)}
                          onChange={(event) =>
                            updateRow(key, { value: event.target.value })
                          }
                          className={`${fieldClass(Boolean(rowError))} sm:max-w-[148px]`}
                        />
                      )}
                      {rowError && (
                        <p
                          id={errorId}
                          className="mt-1.5 font-mono text-xs font-medium text-[#ff8a3d]"
                        >
                          {rowError}
                        </p>
                      )}
                    </td>

                    <td data-label="Unit" className="px-4 py-4 align-top">
                      <input
                        type="text"
                        list={`review-units-${key}`}
                        aria-label={`${meta.label} unit`}
                        aria-invalid={Boolean(rowError)}
                        placeholder={meta.hint}
                        value={rows[key].unit}
                        onBlur={() => handleBlur(key)}
                        onChange={(event) =>
                          updateRow(key, { unit: event.target.value })
                        }
                        className={`${fieldClass(Boolean(rowError))} sm:max-w-[140px]`}
                      />
                      <datalist id={`review-units-${key}`}>
                        {meta.unitOptions.map((u) => (
                          <option key={u} value={u} />
                        ))}
                      </datalist>
                    </td>

                    <td data-label="OCR Confidence" className="px-4 py-4 align-top">
                      <ConfidenceBadge confidence={detail.confidence} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </HudFrame>

      {formError && (
        <div
          ref={errorAlertRef}
          tabIndex={-1}
          role="alert"
          className="mt-4 flex items-start gap-2.5 border border-[rgba(255,77,0,0.5)] bg-[rgba(255,77,0,0.12)] p-3.5 text-sm text-[#ffd5c2] focus:outline-none"
        >
          <AlertTriangle
            size={17}
            className="mt-0.5 shrink-0 text-[#ff4d00]"
            aria-hidden="true"
          />
          <p>{formError}</p>
        </div>
      )}

      <HudFrame
        solid
        className="mt-5 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <p className="flex items-start gap-2 font-mono text-xs text-[#8a8a8e]">
          <Info size={14} className="mt-0.5 shrink-0 text-[#ff8a3d]" aria-hidden="true" />
          Confirming passes these verified values to patient context. Nothing
          is stored on this device.
        </p>
        <div className="ember-btn-wrap">
          <span className="ember-btn-glow" aria-hidden="true" />
          <button
            type="button"
            onClick={confirm}
            className="ember-btn px-5 py-3 font-mono text-xs font-semibold tracking-wider uppercase"
          >
            Confirm &amp; continue
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </HudFrame>
    </div>
  )
}
