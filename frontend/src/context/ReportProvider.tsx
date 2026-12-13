import { useState } from "react"
import type { ReactNode } from "react"
import { ReportContext } from "./report-context"
import type {
  ConfirmedValues,
  OcrResult,
  PatientDetails,
  ScreeningResult,
} from "../types/ocr"

export function ReportProvider({ children }: { children: ReactNode }) {
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null)
  const [confirmedValues, setConfirmedValues] =
    useState<ConfirmedValues | null>(null)
  const [patient, setPatient] = useState<PatientDetails | null>(null)
  const [screening, setScreening] = useState<ScreeningResult | null>(null)

  function reset() {
    setOcrResult(null)
    setConfirmedValues(null)
    setPatient(null)
    setScreening(null)
  }

  function updateOcrResult(result: OcrResult | null) {
    setOcrResult(result)
    setConfirmedValues(null)
    setPatient(null)
    setScreening(null)
  }

  function updateConfirmedValues(values: ConfirmedValues | null) {
    setConfirmedValues(values)
    setPatient(null)
    setScreening(null)
  }

  return (
    <ReportContext.Provider
      value={{
        ocrResult,
        confirmedValues,
        patient,
        screening,
        setOcrResult: updateOcrResult,
        setConfirmedValues: updateConfirmedValues,
        setPatient,
        setScreening,
        reset,
      }}
    >
      {children}
    </ReportContext.Provider>
  )
}
