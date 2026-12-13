import {
  Activity,
  ArrowRight,
  BrainCircuit,
  ClipboardCheck,
  Database,
  FileUp,
  Keyboard,
  LayoutDashboard,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { Link } from "react-router-dom"
import AmbientBloodCanvas from "../components/AmbientBloodCanvas"
import HudFrame from "../components/HudFrame"
import TopNav from "../components/TopNav"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"

const PIPELINE_STAGES = [
  {
    code: "01",
    icon: FileUp,
    title: "Dual Input Paths",
    detail:
      "Upload a lab report (PNG, JPG, multi-page PDF up to 20 MB) or enter all nine CBC parameters manually.",
    tags: ["PaddleOCR", "PDF / Image", "Manual Entry"],
  },
  {
    code: "02",
    icon: ClipboardCheck,
    title: "Verified OCR Gate",
    detail:
      "Uncertain readings, missing units, and duplicate labels are surfaced with source snippets and confidence scores for human confirmation.",
    tags: ["Human-in-Loop", "Unit Check", "No Auto-Guessing"],
  },
  {
    code: "03",
    icon: ShieldCheck,
    title: "WHO 2024 Rules",
    detail:
      "Haemoglobin cutoffs interpreted transparently against age, biological sex, pregnancy status, smoking history, and altitude of residence.",
    tags: ["WHO 2024", "Transparent Rules", "Context-Aware"],
  },
  {
    code: "04",
    icon: BrainCircuit,
    title: "ML Pattern & SHAP",
    detail:
      "XGBoost pattern analysis paired with Isolation Forest anomaly flags, calibrated uncertainty bands, and SHAP driver attribution.",
    tags: ["XGBoost", "SHAP", "Isolation Forest"],
  },
]

const SAFETY_PILLARS = [
  {
    title: "Zero Target Leakage",
    body: "Models never reconstruct haemoglobin via MCH×RBC/10 or MCHC×HCT/100. Evaluation targets clinical confirmation independent of raw Hb cutoffs.",
    meta: "Leakage Audit // Active",
  },
  {
    title: "Verified Values Only",
    body: "Low-confidence extractions, ambiguous duplicate labels, and missing units block progression until explicitly confirmed by a user.",
    meta: "OCR Safety Gate // Mandatory",
  },
  {
    title: "Session-Only Privacy",
    body: "Uploaded reports and confirmed parameters stay in volatile browser memory during the active screening session—never committed to storage.",
    meta: "Zero Persistence // Local State",
  },
  {
    title: "Clinician Review First",
    body: "Unified reports pair plain-language summaries with quantitative cutoffs, SHAP drivers, and longitudinal trend notes for healthcare review.",
    meta: "Decision Support // Non-Diagnostic",
  },
]

const PATIENT_FIELDS = [
  { code: "AGE", label: "Age (years)", note: "WHO 2024 bands (5–11, 12–14, 15–65+)" },
  { code: "SEX", label: "Biological Sex", note: "Adult Hb cutoffs (13.0 vs 12.0 g/dL)" },
  { code: "PRG", label: "Pregnancy Status", note: "Flags trimester-specific clinical review" },
  { code: "SMK", label: "Smoking Status", note: "Never / Former / Current Hb context" },
  { code: "ALT", label: "Altitude (metres)", note: "Residence elevation adjustment context" },
]

export default function LandingHomePage() {
  return (
    <div className="relative min-h-screen bg-black text-[#c4c4c4]">
      <a
        href="#overview-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border focus:border-[#ff4d00] focus:bg-black focus:px-3 focus:py-2 focus:font-mono focus:text-xs focus:text-white"
      >
        Skip to main content
      </a>

      {/* Vertical grid hairlines & noise texture matching sublevel.studio */}
      <div className="hs-vrules" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="hs-grain" aria-hidden="true" />

      <TopNav showReset={false} />

      {/* Full-bleed Hero Canvas Stage */}
      <section className="relative overflow-hidden border-b border-[rgba(230,230,230,0.085)]">
        <AmbientBloodCanvas />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black"
          aria-hidden="true"
        />

        <div
          id="overview-main"
          tabIndex={-1}
          className="relative z-10 mx-auto max-w-[82.5rem] px-4 pt-12 pb-20 outline-none sm:pt-20 sm:pb-28"
        >
          {/* Eyebrow */}
          <div className="mb-8 flex items-center gap-4 font-mono text-[11px] tracking-[0.14em] text-[#8a8a8e] uppercase">
            <span>HemoSense — Screening Index</span>
            <hr className="h-px flex-1 border-0 bg-[rgba(230,230,230,0.1)]" />
            <span className="text-[#ff8a3d]">Prototype // 2026</span>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr] lg:items-stretch">
            <HudFrame className="flex flex-col justify-between p-6 sm:p-10">
              <div>
                <span className="inline-flex items-center gap-2 border border-[rgba(255,77,0,0.4)] bg-[rgba(255,77,0,0.1)] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#ff8a3d] uppercase">
                  <Activity size={13} aria-hidden="true" />
                  AI-Assisted CBC Screening Support
                </span>

                <h1 className="mt-6 text-4xl font-normal tracking-[-0.035em] text-balance text-[#e6e6e6] sm:text-6xl sm:leading-[1.03]">
                  Turn raw CBC reports into explainable screening signals.
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-relaxed font-medium text-pretty text-[#c4c4c4] sm:text-lg">
                  HemoSense parses Complete Blood Count reports via PaddleOCR or
                  direct entry, enforces human verification of every measurement,
                  and pairs transparent WHO 2024 haemoglobin rules with ML
                  pattern &amp; SHAP inspection for clinician review.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <div className="ember-btn-wrap">
                  <span className="ember-btn-glow" aria-hidden="true" />
                  <Link
                    to="/app"
                    className="ember-btn px-6 py-3.5 font-mono text-xs font-semibold tracking-[0.12em] uppercase"
                  >
                    <Sparkles size={14} className="text-[#ff8a3d]" aria-hidden="true" />
                    <span>Launch Screening</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <Link
                  to="/app?mode=manual"
                  className="arcade-metal inline-flex items-center gap-2 px-5 py-3.5 font-mono text-xs font-semibold tracking-wider uppercase"
                >
                  <Keyboard size={14} aria-hidden="true" />
                  Manual Entry
                </Link>

                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 border border-[rgba(230,230,230,0.14)] bg-black/50 px-4 py-3.5 font-mono text-xs font-semibold tracking-wider text-[#c4c4c4] uppercase transition hover:border-[rgba(230,230,230,0.32)] hover:text-white"
                >
                  <LayoutDashboard size={14} aria-hidden="true" />
                  Clinician View
                </Link>
              </div>
            </HudFrame>

            {/* Right Telemetry HUD Panel */}
            <HudFrame solid className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between border-b border-[rgba(230,230,230,0.1)] pb-3 font-mono text-[11px] tracking-widest uppercase">
                  <span className="text-[#8a8a8e]">System Contract</span>
                  <span className="inline-flex items-center gap-1.5 text-[#7dd6a2]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#7dd6a2]" />
                    READY
                  </span>
                </div>

                <dl className="mt-5 space-y-4 font-mono text-xs">
                  <div className="flex items-baseline justify-between gap-4 border-b border-[rgba(230,230,230,0.06)] pb-3">
                    <dt className="text-[#8a8a8e]">CBC PARAMETERS</dt>
                    <dd className="font-semibold text-[#e6e6e6]">
                      9 Indices Tracked
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-[rgba(230,230,230,0.06)] pb-3">
                    <dt className="text-[#8a8a8e]">GUIDELINE ENGINE</dt>
                    <dd className="font-semibold text-[#e6e6e6]">
                      WHO 2024 Hb Cutoffs
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-[rgba(230,230,230,0.06)] pb-3">
                    <dt className="text-[#8a8a8e]">EXPLAINABILITY</dt>
                    <dd className="font-semibold text-[#e6e6e6]">
                      SHAP + Uncertainty Band
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-[rgba(230,230,230,0.06)] pb-3">
                    <dt className="text-[#8a8a8e]">ANOMALY CHECK</dt>
                    <dd className="font-semibold text-[#e6e6e6]">
                      Isolation Forest Gate
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[#8a8a8e]">INPUT FORMATS</dt>
                    <dd className="font-semibold text-[#e6e6e6]">
                      PDF · PNG · JPG · Manual
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 border border-[rgba(255,77,0,0.28)] bg-[rgba(255,77,0,0.07)] p-3.5 font-mono text-[11px] leading-relaxed text-[#e6e6e6]">
                <div className="flex items-start gap-2">
                  <ShieldAlert
                    size={15}
                    className="mt-0.5 shrink-0 text-[#ff4d00]"
                    aria-hidden="true"
                  />
                  <p>
                    <strong className="text-[#ff8a3d]">Medical disclaimer:</strong>{" "}
                    Prototype for screening support only. Does not diagnose.
                    A qualified clinician must review every report.
                  </p>
                </div>
              </div>
            </HudFrame>
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto flex max-w-[82.5rem] flex-col gap-24 px-4 py-20 sm:py-24">
        {/* Section 1: Pipeline Architecture */}
        <section aria-labelledby="pipeline-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(230,230,230,0.1)] pb-6">
            <div>
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#8a8a8e] uppercase">
                01 // Architecture
              </p>
              <h2
                id="pipeline-heading"
                className="mt-2 text-3xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl"
              >
                End-to-End Screening Pipeline
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#8a8a8e]">
              Every extraction passes through explicit human verification before
              combining deterministic WHO rules and explainable ML analysis.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => {
              const Icon = stage.icon
              return (
                <HudFrame
                  key={stage.code}
                  className="flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#ff4d00]">
                        STAGE {stage.code}
                      </span>
                      <span className="border border-[rgba(230,230,230,0.14)] bg-white/[0.03] p-1.5 text-[#e6e6e6]">
                        <Icon size={16} aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#e6e6e6]">
                      {stage.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#c4c4c4]">
                      {stage.detail}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {stage.tags.map((tag) => (
                      <span
                        key={tag}
                        className="bg-[#232326] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#e6e6e6] uppercase"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </HudFrame>
              )
            })}
          </div>
        </section>

        {/* Section 2: 9 CBC Parameters + 5 Patient Context Signals */}
        <section aria-labelledby="parameters-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(230,230,230,0.1)] pb-6">
            <div>
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#8a8a8e] uppercase">
                02 // Structured Inputs
              </p>
              <h2
                id="parameters-heading"
                className="mt-2 text-3xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl"
              >
                Nine CBC Indices &amp; Patient Context
              </h2>
            </div>
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#ff8a3d] uppercase hover:text-white"
            >
              Inspect input workspace <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PARAMETER_KEYS.map((key, index) => {
              const meta = PARAMETER_META[key]
              return (
                <div
                  key={key}
                  className="framed hs-diag-hover flex flex-col justify-between p-5"
                >
                  <i className="corner tl" aria-hidden="true" />
                  <i className="corner tr" aria-hidden="true" />
                  <i className="corner bl" aria-hidden="true" />
                  <i className="corner br" aria-hidden="true" />

                  <div className="relative z-10 flex items-baseline justify-between gap-3">
                    <span className="font-mono text-xs font-semibold text-[#ff4d00]">
                      {String(index + 1).padStart(2, "0")} · {meta.short}
                    </span>
                    <span className="font-mono text-[11px] text-[#8a8a8e]">
                      {meta.hint}
                    </span>
                  </div>
                  <h3 className="relative z-10 mt-2 text-base font-semibold text-[#e6e6e6]">
                    {meta.label}
                  </h3>
                  <p className="relative z-10 mt-1 font-mono text-[11px] text-[#8a8a8e]">
                    Ref guide: {meta.referenceHint}
                  </p>
                </div>
              )
            })}
          </div>

          <HudFrame className="mt-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(230,230,230,0.08)] pb-3">
              <span className="font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
                Patient Context Vector (5 Fields)
              </span>
              <span className="font-mono text-[11px] text-[#8a8a8e]">
                Required for WHO 2024 Threshold Selection
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {PATIENT_FIELDS.map((field) => (
                <div
                  key={field.code}
                  className="border border-[rgba(230,230,230,0.09)] bg-black/40 p-3"
                >
                  <span className="font-mono text-[10px] font-semibold tracking-widest text-[#ff8a3d]">
                    {field.code}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[#e6e6e6]">
                    {field.label}
                  </p>
                  <p className="mt-1 text-xs text-[#8a8a8e]">{field.note}</p>
                </div>
              ))}
            </div>
          </HudFrame>
        </section>

        {/* Section 3: Safety & Architecture Principles */}
        <section aria-labelledby="safety-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(230,230,230,0.1)] pb-6">
            <div>
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#8a8a8e] uppercase">
                03 // Clinical Rigor &amp; Guardrails
              </p>
              <h2
                id="safety-heading"
                className="mt-2 text-3xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl"
              >
                Designed Against Target Leakage &amp; Silent OCR Errors
              </h2>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {SAFETY_PILLARS.map((pillar) => (
              <HudFrame key={pillar.title} className="p-6">
                <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#ff4d00] uppercase">
                  {pillar.meta}
                </p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-[#e6e6e6]">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#c4c4c4]">
                  {pillar.body}
                </p>
              </HudFrame>
            ))}
          </div>
        </section>

        {/* Floating Footer Call-to-Action Card (matching sublevel-studio footer card aesthetic) */}
        <footer className="relative overflow-hidden rounded-2xl border border-[rgba(230,230,230,0.14)] bg-[#08080a] p-6 shadow-[0_12px_36px_rgba(0,0,0,0.75)] sm:p-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              background:
                "radial-gradient(65% 85% at 85% 100%, rgba(255,77,0,0.18), transparent 65%)",
            }}
            aria-hidden="true"
          />
          <div className="relative z-10 grid gap-8 lg:grid-cols-[1.3fr_0.9fr] lg:items-center">
            <div>
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#ff4d00] uppercase">
                Start Session // In-Memory Only
              </p>
              <h2 className="mt-2 text-2xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl">
                Ready to parse or review a CBC report?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#c4c4c4]">
                Run the full OCR verification flow using the built-in sample CBC
                presets, upload your own lab report, or review longitudinal flags
                in the Clinician Dashboard.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <div className="ember-btn-wrap">
                  <span className="ember-btn-glow" aria-hidden="true" />
                  <Link
                    to="/app"
                    className="ember-btn px-5 py-3 font-mono text-xs font-semibold tracking-[0.12em] uppercase"
                  >
                    <ScanLine size={14} aria-hidden="true" />
                    Open Screening App
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                <Link
                  to="/dashboard"
                  className="arcade-metal inline-flex items-center gap-2 px-4 py-3 font-mono text-xs font-semibold uppercase"
                >
                  <Database size={14} aria-hidden="true" />
                  Clinician Dashboard
                </Link>
              </div>
            </div>

            <HudFrame solid className="p-5 font-mono text-xs">
              <p className="text-[10px] tracking-[0.14em] text-[#8a8a8e] uppercase">
                Privacy &amp; Compliance
              </p>
              <ul className="mt-3 space-y-2.5 text-[#c4c4c4]">
                <li className="flex items-start gap-2">
                  <Lock
                    size={13}
                    className="mt-0.5 shrink-0 text-[#7dd6a2]"
                    aria-hidden="true"
                  />
                  <span>No patient data persisted to localStorage or git.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    size={13}
                    className="mt-0.5 shrink-0 text-[#7dd6a2]"
                    aria-hidden="true"
                  />
                  <span>
                    Every OCR value requires explicit user confirmation.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldAlert
                    size={13}
                    className="mt-0.5 shrink-0 text-[#ff8a3d]"
                    aria-hidden="true"
                  />
                  <span>
                    Research prototype only. Not for clinical diagnosis.
                  </span>
                </li>
              </ul>
            </HudFrame>
          </div>
        </footer>
      </div>
    </div>
  )
}
