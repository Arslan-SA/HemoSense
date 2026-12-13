import type { ReactNode } from "react"
import StepStepper from "./StepStepper"
import TopNav from "./TopNav"

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-black text-[#c4c4c4]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border focus:border-[#ff4d00] focus:bg-black focus:px-3 focus:py-2 focus:font-mono focus:text-xs focus:text-white"
      >
        Skip to main content
      </a>

      {/* Background vertical grid lines & subtle film grain */}
      <div className="hs-vrules" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="hs-grain" aria-hidden="true" />

      <TopNav />

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 outline-none"
      >
        <div className="mx-auto max-w-[82.5rem] px-4 py-8 sm:py-10">
          <StepStepper />
          {children}
        </div>
      </main>

      <footer className="relative z-10 border-t border-[rgba(230,230,230,0.1)] bg-[#050506]/90">
        <div className="mx-auto flex max-w-[82.5rem] flex-col gap-3 px-4 py-6 font-mono text-[11px] text-[#8a8a8e] sm:flex-row sm:items-center sm:justify-between">
          <p>
            HEMOSENSE // Research prototype for CBC report digitisation &amp;
            screening support. Session-only memory.
          </p>
          <p className="text-[#c4c4c4]">
            Not for clinical diagnosis or treatment decisions.
          </p>
        </div>
      </footer>
    </div>
  )
}
