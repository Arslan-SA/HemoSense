import { AlertCircle, CheckCircle2, HelpCircle } from "lucide-react"

interface ConfidenceBadgeProps {
  confidence: number | null
}

export default function ConfidenceBadge({
  confidence,
}: ConfidenceBadgeProps) {
  if (confidence === null) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[rgba(230,230,230,0.16)] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-[#8a8a8e]">
        <HelpCircle size={12} aria-hidden="true" />
        No score
      </span>
    )
  }

  const percent = Math.round(confidence * 100)
  if (confidence >= 0.85) {
    return (
      <span
        className="inline-flex items-center gap-1.5 border border-[rgba(125,214,162,0.35)] bg-[rgba(125,214,162,0.09)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7dd6a2]"
        title="OCR confidence score"
      >
        <CheckCircle2 size={12} aria-hidden="true" />
        {percent}%
      </span>
    )
  }

  if (confidence >= 0.7) {
    return (
      <span
        className="inline-flex items-center gap-1.5 border border-[rgba(251,191,36,0.38)] bg-[rgba(251,191,36,0.1)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#fbbf24]"
        title="OCR confidence score"
      >
        <AlertCircle size={12} aria-hidden="true" />
        {percent}%
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 border border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.14)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#ff8a3d]"
      title="Low OCR confidence score"
    >
      <AlertCircle size={12} aria-hidden="true" />
      {percent}%
    </span>
  )
}
