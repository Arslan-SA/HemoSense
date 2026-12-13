import { ArrowLeft, Plus, ShieldCheck } from "lucide-react"
import { Navigate, useNavigate } from "react-router-dom"
import { useReport } from "../context/useReport"
import { formatNumber } from "../lib/format"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"
import type { Severity } from "../types/ocr"

const SEVERITY_META: Record<
  Severity,
  { label: string; badge: string; panel: string }
> = {
  no_anaemia: {
    label: "No anaemia detected",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    panel: "border-emerald-200 bg-emerald-50",
  },
  mild: {
    label: "Mild anaemia",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    panel: "border-amber-200 bg-amber-50",
  },
  moderate: {
    label: "Moderate anaemia",
    badge: "bg-orange-50 text-orange-800 ring-orange-200",
    panel: "border-orange-200 bg-orange-50",
  },
  severe: {
    label: "Severe anaemia",
    badge: "bg-red-50 text-red-700 ring-red-200",
    panel: "border-red-200 bg-red-50",
  },
  not_evaluated: {
    label: "Not evaluated",
    badge: "bg-slate-100 text-slate-600 ring-slate-200",
    panel: "border-slate-200 bg-slate-50",
  },
}

export default function ResultPage() {
  const navigate = useNavigate()
  const { screening, confirmedValues, reset } = useReport()

  if (!screening || !confirmedValues) {
    return <Navigate to="/patient" replace />
  }

  const meta = SEVERITY_META[screening.severity]

  function startOver() {
    reset()
    navigate("/")
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Screening summary
        </h1>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${meta.badge}`}
        >
          {meta.label}
        </span>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        This is the result returned for the values you confirmed. Review it
        alongside the original report.
      </p>

      {screening.demo && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldCheck
            size={17}
            className="mt-0.5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold">Demo data.</span> The screening
            service is not connected in this build. This result is a fixed
            sample, not an assessment of the values shown.
          </p>
        </div>
      )}

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-6 p-5 sm:grid-cols-[1.4fr_1fr] sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Haemoglobin
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-5xl font-semibold tracking-tight text-slate-900">
                {formatNumber(screening.haemoglobin_g_dl)}
              </span>
              <span className="text-lg text-slate-500">g/dL</span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Value sent to the screening service
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${meta.panel}`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Reference cutoff
            </p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900">
              {screening.reference_cutoff_g_dl === null
                ? "Not provided"
                : `${formatNumber(screening.reference_cutoff_g_dl)} g/dL`}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Cutoffs vary by age, sex, pregnancy, altitude, and laboratory
              method.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Returned message
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {screening.message}
          </p>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Values you confirmed
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {PARAMETER_KEYS.map((key) => (
            <div
              key={key}
              className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2"
            >
              <dt className="text-xs text-slate-500">
                {PARAMETER_META[key].label}
              </dt>
              <dd className="whitespace-nowrap text-sm font-medium text-slate-900">
                {formatNumber(confirmedValues[key].value)}{" "}
                <span className="text-xs font-normal text-slate-500">
                  {confirmedValues[key].unit}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck
            size={15}
            className="mt-0.5 shrink-0 text-teal-600"
            aria-hidden="true"
          />
          <p className="max-w-md">
            For clinician review only. Do not use this output as the sole basis
            for a diagnosis or treatment decision.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate("/review")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Review values
          </button>
          <button
            type="button"
            onClick={startOver}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
          >
            <Plus size={16} aria-hidden="true" />
            New report
          </button>
        </div>
      </div>
    </div>
  )
}
