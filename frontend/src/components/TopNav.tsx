import { Menu, RotateCcw, ShieldAlert, X } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useReport } from "../context/useReport"
import { isMockMode } from "../lib/api"

const NAV_ITEMS = [
  { to: "/", label: "Overview" },
  { to: "/app", label: "Screen" },
  { to: "/dashboard", label: "Clinician" },
]

export default function TopNav({ showReset = true }: { showReset?: boolean }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { reset } = useReport()
  const menuId = useId()
  const pillRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menuOpen = menuPath === location.pathname

  useEffect(() => {
    const pop = popoverRef.current
    if (pop && "hidePopover" in pop && pop.matches(":popover-open")) {
      try {
        pop.hidePopover()
      } catch {
        // Ignore if already hidden
      }
    }
  }, [location.pathname])

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const el = pillRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * 100
    const y = ((event.clientY - rect.top) / rect.height) * 100
    el.style.setProperty("--mx", `${x.toFixed(1)}%`)
    el.style.setProperty("--my", `${y.toFixed(1)}%`)
    el.style.setProperty("--lit", "1")
  }

  function handlePointerLeave() {
    pillRef.current?.style.setProperty("--lit", "0")
  }

  function startOver() {
    reset()
    navigate("/app")
  }

  function toggleMenu() {
    const pop = popoverRef.current
    if (pop && "togglePopover" in pop) {
      try {
        pop.togglePopover()
        setMenuPath(pop.matches(":popover-open") ? location.pathname : null)
        return
      } catch {
        // Fallback below
      }
    }
    setMenuPath((prev) =>
      prev === location.pathname ? null : location.pathname,
    )
  }

  function isRouteActive(path: string): boolean {
    if (path === "/") return location.pathname === "/"
    if (path === "/app") {
      return (
        location.pathname === "/app" ||
        location.pathname === "/review" ||
        location.pathname === "/patient" ||
        location.pathname === "/result"
      )
    }
    return location.pathname.startsWith(path)
  }

  return (
    <header className="sticky top-0 z-30 w-full">
      <div className="border-b border-[rgba(255,77,0,0.22)] bg-[rgba(18,8,4,0.9)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[82.5rem] items-center justify-between gap-3 px-4 py-1.5 font-mono text-[11px] text-[#e6e6e6]">
          <div className="flex items-center gap-2">
            <ShieldAlert
              size={13}
              className="shrink-0 text-[#ff4d00]"
              aria-hidden="true"
            />
            <p className="leading-snug">
              <span className="font-semibold uppercase tracking-wider text-[#ff8a3d]">
                Research Prototype
              </span>
              <span className="hidden text-[#c4c4c4] sm:inline">
                {" "}
                — Not a medical device. Extracted CBC values and screening
                output require clinician review.
              </span>
              <span className="text-[#c4c4c4] sm:hidden">
                {" "}
                — Not a medical device. Clinician review required.
              </span>
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 text-[10px] uppercase tracking-widest text-[#8a8a8e] md:inline-flex">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#7dd6a2]"
              aria-hidden="true"
            />
            WHO 2024 // Session-Only Memory
          </span>
        </div>
      </div>

      <div className="hs-pillbar-wrap mx-auto flex max-w-[82.5rem] justify-center px-3 pt-3 sm:px-4">
        <div
          ref={pillRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="hs-pillbar grid h-12 w-full max-w-[940px] grid-cols-[1fr_auto] items-center gap-3 px-3 sm:grid-cols-[1fr_auto_1fr] sm:px-4"
        >
          <i className="hs-pillbar-ex" aria-hidden="true" />
          <i className="hs-pillbar-frame" aria-hidden="true" />
          <i className="hs-pillbar-glint" aria-hidden="true" />
          <i
            className="pointer-events-none absolute top-0 left-0 h-[7px] w-[7px] border border-r-0 border-b-0 border-white/25"
            aria-hidden="true"
          />
          <i
            className="pointer-events-none absolute top-0 right-0 h-[7px] w-[7px] border border-b-0 border-l-0 border-white/25"
            aria-hidden="true"
          />
          <i
            className="pointer-events-none absolute bottom-0 left-0 h-[7px] w-[7px] border border-t-0 border-r-0 border-white/25"
            aria-hidden="true"
          />
          <i
            className="pointer-events-none absolute right-0 bottom-0 h-[7px] w-[7px] border border-t-0 border-l-0 border-white/25"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-lg font-bold tracking-[-0.055em] text-[#f4f4f2] transition hover:text-white"
            >
              <span>
                hemosense<span className="text-[#ff4d00]">.</span>
              </span>
            </Link>
            <span className="hidden font-mono text-[10px] tracking-[0.14em] text-[#8a8a8e] uppercase lg:inline">
              CBC / AI
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="relative z-10 hidden items-center gap-1 sm:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.to)
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-xs px-3 py-1.5 text-xs font-semibold tracking-wide transition ${
                    active
                      ? "bg-white/10 text-[#f6f6f4] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]"
                      : "text-[#c4c4c4] hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="relative z-10 flex items-center justify-end gap-2">
            <span
              className="hidden items-center gap-2 rounded-xs bg-black/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-wide text-[#e6e6e6] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] md:inline-flex"
              title={
                isMockMode
                  ? "Prototype mock fixtures active"
                  : "Connected to FastAPI backend"
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isMockMode
                    ? "bg-[#ff4d00] shadow-[0_0_8px_rgba(255,77,0,0.85)]"
                    : "bg-[#7dd6a2] shadow-[0_0_8px_rgba(125,214,162,0.85)]"
                }`}
                aria-hidden="true"
              />
              <span className="text-[#8a8a8e]">mode:</span>
              <span>{isMockMode ? "demo" : "live"}</span>
            </span>

            {showReset && (
              <button
                type="button"
                onClick={startOver}
                className="arcade-metal inline-flex h-8 items-center gap-1.5 px-2.5 font-mono text-[11px] font-semibold tracking-wider uppercase"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleMenu}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="arcade-metal inline-flex h-8 w-8 items-center justify-center sm:hidden"
            >
              {menuOpen ? (
                <X size={15} aria-hidden="true" />
              ) : (
                <Menu size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile popover navigation */}
      <div
        ref={popoverRef}
        id={menuId}
        popover="auto"
        onToggle={(event) => {
          const nativeEvent = event.nativeEvent as ToggleEvent
          setMenuPath(
            nativeEvent.newState === "open" ? location.pathname : null,
          )
        }}
        className="framed-solid fixed inset-x-4 top-24 z-50 mx-auto max-w-sm p-4 text-[#e6e6e6] shadow-2xl sm:hidden"
        style={!menuOpen ? undefined : { display: "block" }}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-between border px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "border-[rgba(255,77,0,0.45)] bg-[rgba(255,77,0,0.12)] text-white"
                    : "border-[rgba(230,230,230,0.1)] bg-white/[0.02] text-[#c4c4c4] hover:text-white"
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#ff8a3d]">
                    Active
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
