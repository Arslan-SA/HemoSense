import { FLAG_LABELS } from "../types/ocr"

const FLAG_TONES: Record<string, string> = {
  low_confidence:
    "border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.14)] text-[#ff8a3d]",
  suspicious_value:
    "border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.14)] text-[#ff8a3d]",
  unit_missing:
    "border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]",
  unexpected_unit:
    "border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]",
  duplicate_label:
    "border-[rgba(251,191,36,0.4)] bg-[rgba(251,191,36,0.1)] text-[#fbbf24]",
  confidence_missing:
    "border-[rgba(230,230,230,0.18)] bg-white/[0.04] text-[#c4c4c4]",
  manual_entry:
    "border-[rgba(125,214,162,0.35)] bg-[rgba(125,214,162,0.08)] text-[#7dd6a2]",
}

export default function FlagChips({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null

  return (
    <>
      {flags.map((flag) => (
        <span
          key={flag}
          className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
            FLAG_TONES[flag] ??
            "border-[rgba(230,230,230,0.18)] bg-white/[0.04] text-[#c4c4c4]"
          }`}
        >
          {FLAG_LABELS[flag] ?? flag.replaceAll("_", " ")}
        </span>
      ))}
    </>
  )
}
