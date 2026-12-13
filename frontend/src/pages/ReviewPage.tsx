import { AlertTriangle, ArrowLeft, ArrowRight, Info } from "lucide-react"
import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import ConfidenceBadge from "../components/ConfidenceBadge"
import FlagChips from "../components/FlagChips"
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
  return `w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 focus:ring-teal-500/25 ${
    hasError
      ? "border-red-300 focus:border-red-500"
      : "border-slate-200 focus:border-teal-500"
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
    return <Navigate to="/" replace />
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

  const foundCount = PARAMETER_KEYS.length - result.missing_parameters.length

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

  function confirm() {
    const nextErrors: Partial<Record<ParameterKey, string>> = {}

    for (const key of PARAMETER_KEYS) {
      const row = rows[key]
      const raw = row.value.trim()
      const numeric = Number(raw)

      if (!raw) {
        nextErrors[key] = "Enter a value"
      } else if (!Number.isFinite(numeric) || numeric <= 0) {
        nextErrors[key] = "Enter a positive number"
      } else if (!row.unit.trim()) {
        nextErrors[key] = "Enter a unit"
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError("Please fix the highlighted parameters before continuing.")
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
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Upload a different report
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Review extracted values
        </h1>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
            result.review_required
              ? "bg-amber-50 text-amber-800 ring-amber-200"
              : "bg-emerald-50 text-emerald-700 ring-emerald-200"
          }`}
        >
          {result.review_required ? "Needs review" : "Auto-read"}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Compare each value against the original report. Values and units are
        editable; highlighted rows need your attention.
      </p>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="font-medium text-slate-600">
          {result.source.file ?? "Uploaded report"}
        </span>
        <span>
          {foundCount} of {PARAMETER_KEYS.length} parameters found
        </span>
        {result.source.total_pages ? (
          <span>
            {result.source.total_pages} page
            {result.source.total_pages === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {result.warnings.length > 0 && (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Check these before confirming
            </p>
            <ul className="mt-1.5 space-y-1 text-sm text-amber-800">
              {result.warnings.map((warning, index) => (
                <li key={`${warning.code}-${warning.parameter ?? index}`}>
                  {WARNING_LABELS[warning.code] ?? warning.message}
                  {warning.parameter ? (
                    <span className="text-amber-700">
                      {" "}
                      (
                      {PARAMETER_META[
                        warning.parameter as ParameterKey
                      ]?.short ?? warning.parameter}
                      )
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Parameter
                </th>
                <th scope="col" className="px-4 py-3">
                  Value
                </th>
                <th scope="col" className="px-4 py-3">
                  Unit
                </th>
                <th scope="col" className="px-4 py-3">
                  Confidence
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PARAMETER_KEYS.map((key) => {
                const meta = PARAMETER_META[key]
                const parameter = result.parameters[key]
                const ambiguous =
                  parameter && isAmbiguous(parameter) ? parameter : null
                const missing = !parameter
                const detail = parameterDetail(parameter)
                const rowError = errors[key]

                return (
                  <tr
                    key={key}
                    className={missing ? "bg-amber-50/40" : undefined}
                  >
                    <td className="px-4 py-4 align-top">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-slate-900">
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          {meta.short}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {missing && (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                            Not detected — enter manually
                          </span>
                        )}
                        {ambiguous && (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                            Multiple readings
                          </span>
                        )}
                        <FlagChips flags={detail.flags} />
                      </div>

                      {detail.source && (
                        <p
                          className="mt-1.5 max-w-[260px] truncate text-xs text-slate-400"
                          title={detail.source}
                        >
                          “{detail.source}”
                        </p>
                      )}
                      {detail.page !== null && (
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Page {detail.page}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top">
                      {ambiguous ? (
                        <select
                          aria-label={`${meta.label} reading`}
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
                          value={rows[key].value}
                          onChange={(event) =>
                            updateRow(key, { value: event.target.value })
                          }
                          className={`${fieldClass(Boolean(rowError))} max-w-[140px]`}
                        />
                      )}
                      {rowError && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {rowError}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <input
                        type="text"
                        aria-label={`${meta.label} unit`}
                        aria-invalid={Boolean(rowError)}
                        placeholder={meta.hint}
                        value={rows[key].unit}
                        onChange={(event) =>
                          updateRow(key, { unit: event.target.value })
                        }
                        className={`${fieldClass(Boolean(rowError))} max-w-[130px]`}
                      />
                    </td>

                    <td className="px-4 py-4 align-top">
                      <ConfidenceBadge confidence={detail.confidence} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertTriangle
            size={17}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <p>{formError}</p>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-xs text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Confirming passes these edited values to the next step. Nothing is
          stored on this device.
        </p>
        <button
          type="button"
          onClick={confirm}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
        >
          Confirm & continue
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
