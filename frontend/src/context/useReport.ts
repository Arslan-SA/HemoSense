import { useContext } from "react"
import { ReportContext } from "./report-context"
import type { ReportContextValue } from "./report-context"

export function useReport(): ReportContextValue {
  const context = useContext(ReportContext)
  if (!context) {
    throw new Error("useReport must be used inside a ReportProvider")
  }
  return context
}
