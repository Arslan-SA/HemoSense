import { createContext } from "react"
import type {
  ClinicianCaseRecord,
  ConfirmedValues,
  OcrResult,
  PatientDetails,
  ScreeningResult,
} from "../types/ocr"

export interface ReportContextValue {
  ocrResult: OcrResult | null
  confirmedValues: ConfirmedValues | null
  patient: PatientDetails | null
  screening: ScreeningResult | null
  cases: ClinicianCaseRecord[]
  setOcrResult: (result: OcrResult | null) => void
  setConfirmedValues: (values: ConfirmedValues | null) => void
  setPatient: (patient: PatientDetails | null) => void
  setScreening: (result: ScreeningResult | null) => void
  saveCurrentToDashboard: () => string | null
  updateCaseNote: (caseId: string, notes: string) => void
  toggleCaseReviewed: (caseId: string) => void
  reset: () => void
}

export const ReportContext = createContext<ReportContextValue | null>(null)
