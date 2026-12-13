import { FLAG_LABELS } from "../types/ocr"

const FLAG_TONES: Record<string, string> = {
  low_confidence: "bg-red-50 text-red-700 ring-red-200",
  suspicious_value: "bg-red-50 text-red-700 ring-red-200",
  unit_missing: "bg-amber-50 text-amber-800 ring-amber-200",
  unexpected_unit: "bg-amber-50 text-amber-800 ring-amber-200",
  duplicate_label: "bg-amber-50 text-amber-800 ring-amber-200",
  confidence_missing: "bg-slate-100 text-slate-600 ring-slate-200",
  manual_entry: "bg-teal-50 text-teal-700 ring-teal-200",
}

export default function FlagChips({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null

  return (
    <>
      {flags.map((flag) => (
        <span
          key={flag}
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
            FLAG_TONES[flag] ?? "bg-slate-100 text-slate-600 ring-slate-200"
          }`}
        >
          {FLAG_LABELS[flag] ?? flag.replaceAll("_", " ")}
        </span>
      ))}
    </>
  )
}
