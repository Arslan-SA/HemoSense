import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Loader2,
  Lock,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import UploadDropzone from "../components/UploadDropzone"
import { useReport } from "../context/useReport"
import { extractReport, isMockMode } from "../lib/api"
import { fileExtension } from "../lib/format"

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPTED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".pdf"])

const STEPS = [
  {
    icon: ScanLine,
    title: "Read the report",
    text: "Photo or PDF is parsed into the nine CBC parameters.",
  },
  {
    icon: ClipboardCheck,
    title: "Confirm every value",
    text: "Check the extracted numbers, units, and low-confidence flags.",
  },
  {
    icon: ShieldCheck,
    title: "Add context",
    text: "Patient details are combined with your confirmed values.",
  },
  {
    icon: Sparkles,
    title: "See the screening",
    text: "The backend returns a result for clinician review.",
  },
]

function validateFile(file: File): string | null {
  if (!ACCEPTED_EXTENSIONS.has(fileExtension(file.name))) {
    return "Choose a PNG, JPG, or PDF file."
  }
  if (file.size > MAX_BYTES) {
    return "That file is larger than 20 MB. Please upload a smaller report."
  }
  if (file.size === 0) {
    return "That file is empty. Choose a different report."
  }
  return null
}

export default function UploadPage() {
  const navigate = useNavigate()
  const { setOcrResult } = useReport()
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function handleFile(next: File | null) {
    setError(null)
    if (!next) {
      setFile(null)
      return
    }
    const problem = validateFile(next)
    if (problem) {
      setFile(null)
      setError(problem)
      return
    }
    setFile(next)
  }

  async function process(next: File | null) {
    if (!next || loading) return
    const problem = validateFile(next)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setLoading(true)
    try {
      const result = await extractReport(next)
      if (result.status === "failed" || result.status === "error") {
        setError(result.message || "The report could not be read.")
        return
      }
      setOcrResult(result)
      navigate("/review")
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The report could not be processed. Please try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="max-w-2xl">
        <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 ring-1 ring-inset ring-teal-200">
          Research prototype
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Turn a CBC report into reviewable values.
        </h1>
        <p className="mt-3 text-base text-pretty text-slate-600">
          Upload a photo or PDF of a complete blood count. HemoSense extracts
          the values so you can check them before adding patient context and
          requesting screening support.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Upload report
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                One page or a multi-page PDF.
              </p>
            </div>
            <span className="hidden rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500 sm:inline">
              Max 20 MB
            </span>
          </div>

          <div className="mt-4">
            <UploadDropzone
              file={file}
              onFile={handleFile}
              disabled={loading}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertTriangle
                size={17}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>{error}</p>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => process(file)}
              disabled={!file || loading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {loading ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  Extracting values…
                </>
              ) : (
                <>
                  Extract values
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>

            {isMockMode && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  process(
                    new File(["demo"], "sample-cbc-report.png", {
                      type: "image/png",
                    }),
                  )
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:opacity-50"
              >
                <Sparkles size={16} aria-hidden="true" />
                Use demo report
              </button>
            )}
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
            <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            Files are sent for extraction only. This build keeps report data in
            memory for the current session.
          </p>
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              How it works
            </h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map((step) => {
                const Icon = step.icon
                return (
                  <li key={step.title} className="flex gap-3">
                    <span className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-600">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {step.text}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={18}
                className="mt-0.5 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-teal-900">
                  You stay in control
                </p>
                <p className="mt-1 text-xs leading-relaxed text-teal-800">
                  OCR can misread a number or unit. Every value is shown for
                  review, and you must confirm the set before screening
                  continues.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
