import { FileText, UploadCloud, X } from "lucide-react"
import { useId, useRef, useState } from "react"
import { formatFileSize } from "../lib/format"

interface UploadDropzoneProps {
  file: File | null
  onFile: (file: File | null) => void
  disabled?: boolean
}

export default function UploadDropzone({
  file,
  onFile,
  disabled = false,
}: UploadDropzoneProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function pick(files: FileList | null) {
    if (disabled) return
    const next = files?.[0]
    if (next) onFile(next)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={(event) => {
        event.preventDefault()
        setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        pick(event.dataTransfer.files)
      }}
      className={`rounded-2xl border-2 border-dashed p-6 transition sm:p-8 ${
        dragging
          ? "border-teal-500 bg-teal-50/70"
          : "border-slate-300 bg-slate-50/60"
      }`}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          pick(event.target.files)
          event.target.value = ""
        }}
      />

      {file ? (
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="rounded-2xl bg-teal-100 p-3 text-teal-700">
            <FileText size={28} aria-hidden="true" />
          </span>
          <div>
            <p className="break-all text-sm font-semibold text-slate-900">
              {file.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatFileSize(file.size)} · ready to extract
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label
              htmlFor={inputId}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
            >
              Replace file
            </label>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onFile(null)
                inputRef.current?.focus()
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
            >
              <X size={15} aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={`flex cursor-pointer flex-col items-center gap-3 text-center ${
            disabled ? "pointer-events-none opacity-60" : ""
          }`}
        >
          <span className="rounded-2xl bg-teal-100 p-3 text-teal-700">
            <UploadCloud size={28} aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">
              Drop a CBC report here, or browse
            </span>
            <span className="mt-1 block text-xs text-slate-500">
              PNG, JPG, or PDF · up to 20 MB
            </span>
          </span>
          <span className="rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700">
            Choose file
          </span>
        </label>
      )}
    </div>
  )
}
