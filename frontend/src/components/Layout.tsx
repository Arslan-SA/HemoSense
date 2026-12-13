import { Activity, RotateCcw, ShieldAlert } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import type { ReactNode } from "react"
import { useReport } from "../context/useReport"

export default function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { reset } = useReport()

  function startOver() {
    reset()
    navigate("/")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="border-b border-amber-200 bg-amber-50">
        <div className="mx-auto flex max-w-5xl items-start gap-2 px-4 py-2.5 text-xs text-amber-900 sm:items-center">
          <ShieldAlert
            size={15}
            className="mt-0.5 shrink-0 sm:mt-0"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold">Research prototype.</span> Not a
            medical device. Extracted values and screening output must be
            reviewed by a clinician.
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
          >
            <span className="rounded-xl bg-teal-600 p-2 text-white shadow-sm">
              <Activity size={20} aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-semibold tracking-tight text-slate-900">
                HemoSense
              </span>
              <span className="hidden text-xs text-slate-500 sm:block">
                CBC screening support
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={startOver}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Start over
          </button>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">{children}</div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            HemoSense is a research prototype for report digitisation and
            screening support.
          </p>
          <p>Not for diagnosis or treatment decisions.</p>
        </div>
      </footer>
    </div>
  )
}
