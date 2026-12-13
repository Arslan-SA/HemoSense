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
      className={`relative border border-dashed p-6 transition sm:p-8 ${
        dragging
          ? "border-[#ff4d00] bg-[rgba(255,77,0,0.08)]"
          : "border-[rgba(230,230,230,0.22)] bg-black/50 hover:border-[rgba(230,230,230,0.35)]"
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
          <span className="border border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.12)] p-3 text-[#ff8a3d]">
            <FileText size={26} aria-hidden="true" />
          </span>
          <div>
            <p className="break-all text-sm font-semibold text-[#e6e6e6]">
              {file.name}
            </p>
            <p className="mt-1 font-mono text-xs text-[#8a8a8e]">
              {formatFileSize(file.size)} · READY FOR PADDLEOCR EXTRACTION
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <label
              htmlFor={inputId}
              className="arcade-metal cursor-pointer px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider"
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
              className="inline-flex items-center gap-1.5 border border-[rgba(230,230,230,0.12)] px-3.5 py-2 font-mono text-xs font-medium uppercase tracking-wider text-[#8a8a8e] transition hover:border-[rgba(230,230,230,0.28)] hover:text-[#e6e6e6] disabled:opacity-50"
            >
              <X size={14} aria-hidden="true" />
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
          <span className="border border-[rgba(255,77,0,0.4)] bg-[rgba(255,77,0,0.1)] p-3 text-[#ff8a3d]">
            <UploadCloud size={26} aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-[#e6e6e6]">
              Drop a CBC report here, or browse
            </span>
            <span className="mt-1 block font-mono text-xs text-[#8a8a8e]">
              PNG · JPG · PDF · MAX 20 MB · MULTI-PAGE SUPPORTED
            </span>
          </span>
          <span className="arcade-metal mt-1 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#e6e6e6]">
            Select file
          </span>
        </label>
      )}
    </div>
  )
}
