import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  LayoutDashboard,
  Plus,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Table as TableIcon,
} from "lucide-react"
import { useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import HudFrame from "../components/HudFrame"
import { useReport } from "../context/useReport"
import { formatNumber } from "../lib/format"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"
import type { Severity } from "../types/ocr"

const SEVERITY_META: Record<
  Severity,
  {
    label: string
    badge: string
    panel: string
    barColor: string
    icon: typeof CheckCircle2
  }
> = {
  no_anaemia: {
    label: "No anaemia detected",
    badge:
      "border-[rgba(125,214,162,0.4)] bg-[rgba(125,214,162,0.1)] text-[#7dd6a2]",
    panel: "border-[rgba(125,214,162,0.3)] bg-[rgba(125,214,162,0.06)]",
    barColor: "#7dd6a2",
    icon: CheckCircle2,
  },
  mild: {
    label: "Mild anaemia range",
    badge:
      "border-[rgba(251,191,36,0.45)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]",
    panel: "border-[rgba(251,191,36,0.35)] bg-[rgba(251,191,36,0.06)]",
    barColor: "#fbbf24",
    icon: AlertTriangle,
  },
  moderate: {
    label: "Moderate anaemia range",
    badge:
      "border-[rgba(251,146,60,0.5)] bg-[rgba(251,146,60,0.12)] text-[#fb923c]",
    panel: "border-[rgba(251,146,60,0.4)] bg-[rgba(251,146,60,0.08)]",
    barColor: "#fb923c",
    icon: AlertTriangle,
  },
  severe: {
    label: "Severe anaemia range",
    badge:
      "border-[rgba(255,77,0,0.6)] bg-[rgba(255,77,0,0.16)] text-[#ff8a3d]",
    panel: "border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.1)]",
    barColor: "#ff4d00",
    icon: ShieldAlert,
  },
  not_evaluated: {
    label: "Clinician evaluation required",
    badge:
      "border-[rgba(230,230,230,0.24)] bg-white/[0.06] text-[#e6e6e6]",
    panel: "border-[rgba(230,230,230,0.2)] bg-white/[0.03]",
    barColor: "#8a8a8e",
    icon: Activity,
  },
}

export default function ResultPage() {
  const navigate = useNavigate()
  const {
    screening,
    confirmedValues,
    patient,
    saveCurrentToDashboard,
    reset,
  } = useReport()
  const [showShapTable, setShowShapTable] = useState(false)
  const [savedCaseId, setSavedCaseId] = useState<string | null>(null)

  if (!screening || !confirmedValues) {
    return <Navigate to="/patient" replace />
  }

  const meta = SEVERITY_META[screening.severity]
  const SeverityIcon = meta.icon

  const hb = screening.haemoglobin_g_dl
  const cutoff = screening.reference_cutoff_g_dl
  const hbScaleMax = 20
  const hbPct = Math.max(2, Math.min(100, (hb / hbScaleMax) * 100))
  const cutoffPct =
    cutoff !== null
      ? Math.max(2, Math.min(98, (cutoff / hbScaleMax) * 100))
      : null

  function startOver() {
    reset()
    navigate("/app")
  }

  function handleSaveToDashboard() {
    if (savedCaseId) {
      navigate("/dashboard")
      return
    }
    const id = saveCurrentToDashboard()
    if (id) {
      setSavedCaseId(id)
      navigate("/dashboard")
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl">
          Unified screening report
        </h1>
        <span
          className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider ${meta.badge}`}
        >
          <SeverityIcon size={14} aria-hidden="true" />
          {meta.label}
        </span>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-[#c4c4c4]">
        Structured WHO 2024 haemoglobin interpretation paired with ML pattern
        analysis and confirmed CBC measurements for clinician review.
      </p>

      {screening.demo && (
        <HudFrame className="mt-5 border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.08)] p-3.5 text-sm text-[#fde68a]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              size={17}
              className="mt-0.5 shrink-0 text-[#fbbf24]"
              aria-hidden="true"
            />
            <p>
              <strong className="font-mono text-xs uppercase tracking-wider text-[#fbbf24]">
                Prototype Demo Output:
              </strong>{" "}
              Backend API is disconnected in this build. The screening preview
              and SHAP values below illustrate the target unified report
              contract.
            </p>
          </div>
        </HudFrame>
      )}

      {/* Primary WHO 2024 Haemoglobin Readout */}
      <HudFrame solid className="mt-5 overflow-hidden">
        <div className="grid gap-6 p-5 sm:grid-cols-[1.35fr_1fr] sm:p-6">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-wider text-[#8a8a8e] uppercase">
              Confirmed Haemoglobin (Hb)
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-mono text-5xl font-semibold tracking-tight text-[#e6e6e6] tabular-nums">
                {formatNumber(hb)}
              </span>
              <span className="font-mono text-lg text-[#8a8a8e]">g/dL</span>
            </div>

            {/* Visual Hb vs WHO Cutoff Scale */}
            <div className="mt-5">
              <div className="flex justify-between font-mono text-[10px] text-[#8a8a8e] uppercase">
                <span>0 g/dL</span>
                <span>
                  {cutoff !== null
                    ? `WHO Cutoff: ${formatNumber(cutoff)} g/dL`
                    : "Cutoff: Clinician-defined"}
                </span>
                <span>20 g/dL</span>
              </div>
              <div className="relative mt-1.5 h-3 w-full border border-[rgba(230,230,230,0.16)] bg-black">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${hbPct}%`,
                    backgroundColor: meta.barColor,
                  }}
                />
                {cutoffPct !== null && (
                  <div
                    className="absolute inset-y-[-4px] w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                    style={{ left: `${cutoffPct}%` }}
                    title={`Reference cutoff: ${cutoff} g/dL`}
                  />
                )}
              </div>
            </div>

            {patient && (
              <p className="mt-4 font-mono text-xs text-[#8a8a8e]">
                CONTEXT: {patient.age}y · {patient.sex.toUpperCase()}
                {patient.pregnant ? " · PREGNANT" : ""} ·{" "}
                {patient.smoking.toUpperCase()} SMOKER · {patient.altitude_m}m
              </p>
            )}
          </div>

          <div className={`border p-4 ${meta.panel}`}>
            <p className="font-mono text-[11px] font-semibold tracking-wider text-[#e6e6e6] uppercase">
              WHO 2024 Reference Cutoff
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#e6e6e6] tabular-nums">
              {cutoff === null
                ? "Requires clinical review"
                : `${formatNumber(cutoff)} g/dL`}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#c4c4c4]">
              {screening.who_rule_note ??
                "Cutoffs vary by age, sex, pregnancy status, smoking history, and altitude."}
            </p>
          </div>
        </div>

        <div className="border-t border-[rgba(230,230,230,0.08)] bg-white/[0.02] px-5 py-4 sm:px-6">
          <p className="font-mono text-[11px] font-semibold tracking-wider text-[#8a8a8e] uppercase">
            Guideline Engine Message
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#e6e6e6]">
            {screening.message}
          </p>
        </div>
      </HudFrame>

      {/* ML Pattern Analysis, Anomaly Gate & SHAP Explainability */}
      {(screening.ml_pattern || screening.shap_contributions) && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[0.95fr_1.25fr]">
          {screening.ml_pattern && (
            <HudFrame solid className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[rgba(230,230,230,0.08)] pb-3">
                  <h2 className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
                    <BrainCircuit
                      size={15}
                      className="text-[#ff4d00]"
                      aria-hidden="true"
                    />
                    ML Pattern &amp; Anomaly Gate
                  </h2>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      screening.ml_pattern.anomaly_status === "unusual"
                        ? "border-[rgba(255,77,0,0.5)] bg-[rgba(255,77,0,0.14)] text-[#ff8a3d]"
                        : "border-[rgba(125,214,162,0.35)] bg-[rgba(125,214,162,0.09)] text-[#7dd6a2]"
                    }`}
                  >
                    {screening.ml_pattern.anomaly_status === "unusual"
                      ? "Unusual Input Flag"
                      : "Normal Indices"}
                  </span>
                </div>

                <p className="mt-4 text-base font-semibold text-[#e6e6e6]">
                  {screening.ml_pattern.label}
                </p>

                <dl className="mt-4 space-y-2.5 font-mono text-xs">
                  <div className="flex items-baseline justify-between border-b border-[rgba(230,230,230,0.06)] pb-2">
                    <dt className="text-[#8a8a8e]">PATTERN SIGNAL</dt>
                    <dd className="font-semibold text-[#e6e6e6] tabular-nums">
                      {Math.round(screening.ml_pattern.probability * 100)}%
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between border-b border-[rgba(230,230,230,0.06)] pb-2">
                    <dt className="text-[#8a8a8e]">UNCERTAINTY BAND</dt>
                    <dd className="text-[#c4c4c4] tabular-nums">
                      {Math.round(
                        screening.ml_pattern.uncertainty_band[0] * 100,
                      )}
                      % –{" "}
                      {Math.round(
                        screening.ml_pattern.uncertainty_band[1] * 100,
                      )}
                      %
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-[#8a8a8e]">ENGINE</dt>
                    <dd className="text-right text-[#c4c4c4]">
                      {screening.ml_pattern.model_name}
                    </dd>
                  </div>
                </dl>

                {screening.ml_pattern.anomaly_reason && (
                  <p className="mt-4 border border-[rgba(230,230,230,0.09)] bg-black/50 p-3 font-mono text-[11px] leading-relaxed text-[#c4c4c4]">
                    {screening.ml_pattern.anomaly_reason}
                  </p>
                )}
              </div>

              {screening.clinical_flags &&
                screening.clinical_flags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[rgba(230,230,230,0.08)] pt-3">
                    {screening.clinical_flags.map((flag) => (
                      <span
                        key={flag}
                        className="border border-[rgba(255,77,0,0.35)] bg-[rgba(255,77,0,0.08)] px-2 py-0.5 font-mono text-[10px] text-[#ff8a3d]"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
            </HudFrame>
          )}

          {screening.shap_contributions && (
            <HudFrame solid className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(230,230,230,0.08)] pb-3">
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
                    SHAP Feature Attribution
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8a8a8e]">
                    Positive values push anaemia risk signal higher; negative
                    values push lower.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShapTable((prev) => !prev)}
                  className="arcade-metal inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase"
                >
                  <TableIcon size={12} aria-hidden="true" />
                  {showShapTable ? "Show chart" : "Data table"}
                </button>
              </div>

              {showShapTable ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <caption className="sr-only">
                      SHAP feature contributions for CBC parameters
                    </caption>
                    <thead className="border-b border-[rgba(230,230,230,0.1)] text-[#8a8a8e] uppercase">
                      <tr>
                        <th scope="col" className="py-2 pr-3">
                          Feature
                        </th>
                        <th scope="col" className="py-2 pr-3">
                          Observed
                        </th>
                        <th scope="col" className="py-2 pr-3">
                          SHAP Impact
                        </th>
                        <th scope="col" className="py-2">
                          Direction
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(230,230,230,0.06)]">
                      {screening.shap_contributions.map((item) => (
                        <tr key={item.parameter}>
                          <th scope="row" className="py-2.5 pr-3 font-semibold text-[#e6e6e6]">
                            {item.label}
                          </th>
                          <td className="py-2.5 pr-3 text-[#c4c4c4] tabular-nums">
                            {item.value_display}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-[#e6e6e6]">
                            {item.impact > 0 ? `+${item.impact}` : item.impact}
                          </td>
                          <td
                            className={`py-2.5 ${
                              item.impact >= 0
                                ? "text-[#ff8a3d]"
                                : "text-[#7dd6a2]"
                            }`}
                          >
                            {item.impact >= 0 ? "Higher signal" : "Lower signal"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={screening.shap_contributions}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="rgba(230,230,230,0.07)"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        stroke="#8a8a8e"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        stroke="#c4c4c4"
                        fontSize={11}
                        width={68}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.04)" }}
                        contentStyle={{
                          backgroundColor: "#09090b",
                          border: "1px solid rgba(230,230,230,0.2)",
                          color: "#e6e6e6",
                          fontFamily: "Geist Mono, monospace",
                          fontSize: "12px",
                        }}
                      />
                      <ReferenceLine
                        x={0}
                        stroke="rgba(230,230,230,0.35)"
                      />
                      <Bar dataKey="impact" radius={[2, 2, 2, 2]}>
                        {screening.shap_contributions.map((entry) => (
                          <Cell
                            key={entry.parameter}
                            fill={entry.impact >= 0 ? "#ff4d00" : "#7dd6a2"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </HudFrame>
          )}
        </div>
      )}

      {/* Plain-Language Summary */}
      {screening.plain_language_summary && (
        <HudFrame solid className="mt-5 p-5 sm:p-6">
          <p className="font-mono text-[11px] font-semibold tracking-wider text-[#ff8a3d] uppercase">
            Plain-Language Explanation Summary
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#e6e6e6]">
            {screening.plain_language_summary}
          </p>
        </HudFrame>
      )}

      {/* Confirmed 9-Parameter Matrix */}
      <HudFrame solid className="mt-5 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[rgba(230,230,230,0.08)] pb-3">
          <h2 className="font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
            Confirmed CBC Parameters
          </h2>
          <span className="font-mono text-[11px] text-[#8a8a8e]">
            9 INDICES VERIFIED BY USER
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {PARAMETER_KEYS.map((key) => (
            <div
              key={key}
              className="flex items-baseline justify-between gap-3 border-b border-[rgba(230,230,230,0.06)] pb-2.5"
            >
              <dt className="text-xs text-[#8a8a8e]">
                {PARAMETER_META[key].label}
              </dt>
              <dd className="whitespace-nowrap font-mono text-sm font-semibold text-[#e6e6e6] tabular-nums">
                {formatNumber(confirmedValues[key].value)}{" "}
                <span className="text-xs font-normal text-[#8a8a8e]">
                  {confirmedValues[key].unit}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </HudFrame>

      {/* Actions */}
      <div className="no-print mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2 text-xs text-[#8a8a8e]">
          <ShieldCheck
            size={15}
            className="mt-0.5 shrink-0 text-[#ff8a3d]"
            aria-hidden="true"
          />
          <p className="max-w-md">
            For clinician review only. Do not use this output as the sole basis
            for a diagnosis or treatment decision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/review")}
            className="arcade-metal inline-flex items-center gap-1.5 px-3.5 py-2.5 font-mono text-xs font-semibold uppercase"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Review values
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="arcade-metal inline-flex items-center gap-1.5 px-3.5 py-2.5 font-mono text-xs font-semibold uppercase"
          >
            <Printer size={14} aria-hidden="true" />
            Print summary
          </button>

          <button
            type="button"
            onClick={handleSaveToDashboard}
            className="arcade-metal inline-flex items-center gap-1.5 px-3.5 py-2.5 font-mono text-xs font-semibold text-[#7dd6a2] uppercase"
          >
            <LayoutDashboard size={14} aria-hidden="true" />
            Save to Clinician View
          </button>

          <div className="ember-btn-wrap">
            <span className="ember-btn-glow" aria-hidden="true" />
            <button
              type="button"
              onClick={startOver}
              className="ember-btn px-4 py-2.5 font-mono text-xs font-semibold uppercase"
            >
              <Plus size={14} aria-hidden="true" />
              New report
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
