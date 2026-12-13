import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Plus,
  ShieldAlert,
  TrendingDown,
} from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  CartesianGrid,
  Line,
  LineChart,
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
import type { ClinicianCaseRecord, Severity } from "../types/ocr"

type QueueFilter = "all" | "pending" | "anaemia" | "anomaly"

const SEVERITY_CHIP: Record<Severity, { label: string; cls: string }> = {
  no_anaemia: {
    label: "No anaemia",
    cls: "border-[rgba(125,214,162,0.35)] bg-[rgba(125,214,162,0.09)] text-[#7dd6a2]",
  },
  mild: {
    label: "Mild",
    cls: "border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]",
  },
  moderate: {
    label: "Moderate",
    cls: "border-[rgba(251,146,60,0.45)] bg-[rgba(251,146,60,0.12)] text-[#fb923c]",
  },
  severe: {
    label: "Severe",
    cls: "border-[rgba(255,77,0,0.55)] bg-[rgba(255,77,0,0.16)] text-[#ff8a3d]",
  },
  not_evaluated: {
    label: "Unclassified",
    cls: "border-[rgba(230,230,230,0.2)] bg-white/[0.05] text-[#c4c4c4]",
  },
}

export default function DashboardPage() {
  const { cases, updateCaseNote, toggleCaseReviewed } = useReport()
  const [filter, setFilter] = useState<QueueFilter>("all")
  const [selectedId, setSelectedId] = useState<string>(
    () => cases[0]?.id ?? "",
  )

  const filteredCases = useMemo(() => {
    return cases.filter((item) => {
      if (filter === "pending") return item.reviewStatus === "pending"
      if (filter === "anaemia") {
        return (
          item.screening.severity === "mild" ||
          item.screening.severity === "moderate" ||
          item.screening.severity === "severe"
        )
      }
      if (filter === "anomaly") {
        return item.screening.ml_pattern?.anomaly_status === "unusual"
      }
      return true
    })
  }, [cases, filter])

  const selectedCase: ClinicianCaseRecord | undefined =
    filteredCases.find((item) => item.id === selectedId) ?? filteredCases[0]

  const pendingCount = cases.filter((c) => c.reviewStatus === "pending").length
  const flaggedCount = cases.filter(
    (c) =>
      c.screening.severity !== "no_anaemia" ||
      c.screening.ml_pattern?.anomaly_status === "unusual",
  ).length

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 border border-[rgba(255,77,0,0.4)] bg-[rgba(255,77,0,0.1)] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#ff8a3d] uppercase">
            Clinician Review Workspace
          </span>
          <h1 className="mt-3 text-2xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl">
            Report queue, trends &amp; screening notes
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#c4c4c4]">
            Review session screenings alongside anonymized prototype cases. All
            notes and review flags remain in volatile browser memory.
          </p>
        </div>

        <div className="ember-btn-wrap">
          <span className="ember-btn-glow" aria-hidden="true" />
          <Link
            to="/app"
            className="ember-btn px-4 py-2.5 font-mono text-xs font-semibold uppercase"
          >
            <Plus size={14} aria-hidden="true" />
            New screening
          </Link>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <HudFrame solid className="p-4">
          <p className="font-mono text-[10px] tracking-widest text-[#8a8a8e] uppercase">
            Session Queue
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#e6e6e6] tabular-nums">
            {cases.length} Reports
          </p>
        </HudFrame>
        <HudFrame solid className="p-4">
          <p className="font-mono text-[10px] tracking-widest text-[#8a8a8e] uppercase">
            Pending Clinician Sign-off
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#fbbf24] tabular-nums">
            {pendingCount} Pending
          </p>
        </HudFrame>
        <HudFrame solid className="p-4">
          <p className="font-mono text-[10px] tracking-widest text-[#8a8a8e] uppercase">
            Active Screening Flags
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#ff8a3d] tabular-nums">
            {flaggedCount} Flagged
          </p>
        </HudFrame>
      </div>

      {/* Filter Bar */}
      <div
        role="group"
        aria-label="Filter screening queue"
        className="mt-6 flex flex-wrap gap-2"
      >
        {(
          [
            { id: "all", label: "All reports" },
            { id: "pending", label: "Pending review" },
            { id: "anaemia", label: "Anaemia flagged" },
            { id: "anomaly", label: "Unusual pattern" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`border px-3 py-1.5 font-mono text-xs font-semibold uppercase transition ${
              filter === tab.id
                ? "border-[#ff4d00] bg-[rgba(255,77,0,0.14)] text-[#fff1e2]"
                : "border-[rgba(230,230,230,0.14)] bg-[#09090b] text-[#8a8a8e] hover:text-[#e6e6e6]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[0.95fr_1.45fr]">
        {/* Left: Queue */}
        <section aria-label="Screening reports queue" className="space-y-3">
          {filteredCases.length === 0 ? (
            <HudFrame solid className="p-6 text-center">
              <p className="font-mono text-xs text-[#8a8a8e]">
                No reports match this filter.
              </p>
            </HudFrame>
          ) : (
            filteredCases.map((item) => {
              const active = selectedCase?.id === item.id
              const sev = SEVERITY_CHIP[item.screening.severity]
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full border p-4 text-left transition ${
                    active
                      ? "border-[#ff4d00] bg-[rgba(255,77,0,0.09)]"
                      : "border-[rgba(230,230,230,0.11)] bg-[#09090b] hover:border-[rgba(230,230,230,0.28)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#e6e6e6]">
                      {item.id}
                    </span>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${sev.cls}`}
                    >
                      {sev.label}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm font-semibold text-[#e6e6e6]">
                    {item.label}
                    {item.isSessionRecord ? (
                      <span className="ml-2 font-mono text-[10px] text-[#7dd6a2] uppercase">
                        [Session]
                      </span>
                    ) : (
                      <span className="ml-2 font-mono text-[10px] text-[#8a8a8e] uppercase">
                        [Demo]
                      </span>
                    )}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8a8a8e]">
                    <span>
                      Hb {formatNumber(item.values.haemoglobin.value)} g/dL · MCV{" "}
                      {formatNumber(item.values.mcv.value)} fL
                    </span>
                    <span
                      className={
                        item.reviewStatus === "reviewed"
                          ? "text-[#7dd6a2]"
                          : "text-[#fbbf24]"
                      }
                    >
                      {item.reviewStatus === "reviewed"
                        ? "Reviewed"
                        : "Pending"}
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </section>

        {/* Right: Case Inspector */}
        {selectedCase && (
          <div className="space-y-5">
            <HudFrame solid className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[rgba(230,230,230,0.08)] pb-4">
                <div>
                  <p className="font-mono text-[11px] text-[#8a8a8e] uppercase">
                    {selectedCase.id} · {selectedCase.timestamp}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[#e6e6e6]">
                    {selectedCase.label}
                  </h2>
                  <p className="mt-1 font-mono text-xs text-[#c4c4c4]">
                    {selectedCase.patient.age}y ·{" "}
                    {selectedCase.patient.sex.toUpperCase()} ·{" "}
                    {selectedCase.patient.smoking.toUpperCase()} SMOKER ·{" "}
                    {selectedCase.patient.altitude_m}m
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleCaseReviewed(selectedCase.id)}
                  className={`arcade-metal inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase ${
                    selectedCase.reviewStatus === "reviewed"
                      ? "text-[#7dd6a2]"
                      : "text-[#fbbf24]"
                  }`}
                >
                  {selectedCase.reviewStatus === "reviewed" ? (
                    <>
                      <CheckCircle2 size={14} aria-hidden="true" />
                      Reviewed (Reopen)
                    </>
                  ) : (
                    <>
                      <Activity size={14} aria-hidden="true" />
                      Mark Reviewed
                    </>
                  )}
                </button>
              </div>

              {/* Flags */}
              {selectedCase.screening.clinical_flags &&
                selectedCase.screening.clinical_flags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {selectedCase.screening.clinical_flags.map((flag) => (
                      <span
                        key={flag}
                        className="inline-flex items-center gap-1 border border-[rgba(255,77,0,0.35)] bg-[rgba(255,77,0,0.09)] px-2.5 py-1 font-mono text-[11px] text-[#ff8a3d]"
                      >
                        <AlertTriangle size={12} aria-hidden="true" />
                        {flag}
                      </span>
                    ))}
                  </div>
                )}

              {/* Longitudinal Hb & MCV Trend */}
              <div className="mt-5 border border-[rgba(230,230,230,0.09)] bg-black/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
                    <TrendingDown
                      size={14}
                      className="text-[#ff4d00]"
                      aria-hidden="true"
                    />
                    Haemoglobin &amp; MCV Trend
                  </h3>
                  <span className="font-mono text-[10px] text-[#8a8a8e] uppercase">
                    WHO Cutoff:{" "}
                    {selectedCase.screening.reference_cutoff_g_dl ?? "N/A"} g/dL
                  </span>
                </div>

                <div className="mt-3 h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={selectedCase.history}
                      margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid stroke="rgba(230,230,230,0.07)" />
                      <XAxis
                        dataKey="date"
                        stroke="#8a8a8e"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="hb"
                        domain={[5, 18]}
                        stroke="#ff8a3d"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="mcv"
                        orientation="right"
                        domain={[55, 110]}
                        stroke="#7dd6a2"
                        fontSize={11}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#09090b",
                          border: "1px solid rgba(230,230,230,0.2)",
                          color: "#e6e6e6",
                          fontFamily: "Geist Mono, monospace",
                          fontSize: "12px",
                        }}
                      />
                      {selectedCase.screening.reference_cutoff_g_dl !== null && (
                        <ReferenceLine
                          yAxisId="hb"
                          y={selectedCase.screening.reference_cutoff_g_dl}
                          stroke="rgba(255,255,255,0.4)"
                          strokeDasharray="4 4"
                        />
                      )}
                      <Line
                        yAxisId="hb"
                        type="monotone"
                        dataKey="hb"
                        name="Hb (g/dL)"
                        stroke="#ff4d00"
                        strokeWidth={2}
                        dot={{ r: 4, fill: "#ff4d00" }}
                      />
                      <Line
                        yAxisId="mcv"
                        type="monotone"
                        dataKey="mcv"
                        name="MCV (fL)"
                        stroke="#7dd6a2"
                        strokeWidth={2}
                        dot={{ r: 4, fill: "#7dd6a2" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Confirmed CBC grid */}
              <div className="mt-5">
                <h3 className="font-mono text-xs font-semibold tracking-wider text-[#8a8a8e] uppercase">
                  Confirmed CBC Values
                </h3>
                <dl className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PARAMETER_KEYS.map((key) => (
                    <div
                      key={key}
                      className="border border-[rgba(230,230,230,0.08)] bg-black/40 px-3 py-2"
                    >
                      <dt className="font-mono text-[10px] text-[#8a8a8e]">
                        {PARAMETER_META[key].short}
                      </dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold text-[#e6e6e6] tabular-nums">
                        {formatNumber(selectedCase.values[key].value)}{" "}
                        <span className="text-[11px] font-normal text-[#8a8a8e]">
                          {selectedCase.values[key].unit}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Clinician Notes */}
              <div className="mt-5">
                <label
                  htmlFor="clinician-notes"
                  className="flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase"
                >
                  <ClipboardEdit
                    size={14}
                    className="text-[#ff8a3d]"
                    aria-hidden="true"
                  />
                  Clinician Review Notes (Session-Only)
                </label>
                <textarea
                  id="clinician-notes"
                  rows={3}
                  value={selectedCase.notes}
                  onChange={(event) =>
                    updateCaseNote(selectedCase.id, event.target.value)
                  }
                  placeholder="Add clinical correlation, ferritin follow-up, or verification notes…"
                  className="mt-2 w-full border border-[rgba(230,230,230,0.18)] bg-black/60 p-3 text-sm text-[#e6e6e6] placeholder:text-[#66666c] focus:border-[#ff4d00] focus:outline-none"
                />
              </div>

              <div className="mt-4 flex items-start gap-2 font-mono text-[11px] text-[#8a8a8e]">
                <ShieldAlert
                  size={14}
                  className="mt-0.5 shrink-0 text-[#ff4d00]"
                  aria-hidden="true"
                />
                <p>
                  Prototype clinician view. Do not enter personally identifiable
                  patient data.
                </p>
              </div>
            </HudFrame>
          </div>
        )}
      </div>
    </div>
  )
}
