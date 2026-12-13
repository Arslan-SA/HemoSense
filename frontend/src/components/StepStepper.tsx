import { Check } from "lucide-react"
import { useLocation } from "react-router-dom"

const WORKFLOW_STEPS = [
  { path: "/app", code: "01", label: "Input Report" },
  { path: "/review", code: "02", label: "Verify CBC" },
  { path: "/patient", code: "03", label: "Patient Context" },
  { path: "/result", code: "04", label: "Screening" },
]

export default function StepStepper() {
  const { pathname } = useLocation()
  const activeIndex = WORKFLOW_STEPS.findIndex((step) => step.path === pathname)

  if (activeIndex === -1) return null

  return (
    <nav aria-label="Screening workflow progress" className="mb-8">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {WORKFLOW_STEPS.map((step, index) => {
          const completed = index < activeIndex
          const current = index === activeIndex
          return (
            <li
              key={step.path}
              aria-current={current ? "step" : undefined}
              className={`relative flex items-center gap-2.5 border px-3 py-2.5 transition ${
                current
                  ? "border-[rgba(255,77,0,0.55)] bg-[rgba(255,77,0,0.08)] text-[#e6e6e6]"
                  : completed
                    ? "border-[rgba(125,214,162,0.3)] bg-[rgba(125,214,162,0.05)] text-[#c4c4c4]"
                    : "border-[rgba(230,230,230,0.09)] bg-white/[0.015] text-[#8a8a8e]"
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] font-semibold ${
                  current
                    ? "border-[#ff4d00] bg-[#ff4d00] text-black"
                    : completed
                      ? "border-[#7dd6a2] bg-[rgba(125,214,162,0.16)] text-[#7dd6a2]"
                      : "border-[rgba(230,230,230,0.18)] text-[#8a8a8e]"
                }`}
              >
                {completed ? <Check size={12} aria-hidden="true" /> : step.code}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-mono text-[11px] font-semibold uppercase tracking-wider">
                  {step.label}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
