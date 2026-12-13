interface ConfidenceBadgeProps {
  confidence: number | null
}

export default function ConfidenceBadge({
  confidence,
}: ConfidenceBadgeProps) {
  if (confidence === null) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
        No score
      </span>
    )
  }

  const percent = Math.round(confidence * 100)
  const tone =
    confidence >= 0.85
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : confidence >= 0.7
        ? "bg-amber-50 text-amber-700 ring-amber-200"
        : "bg-red-50 text-red-700 ring-red-200"

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}
      title="OCR confidence score"
    >
      {percent}%
    </span>
  )
}
