import { createContext } from "react"
import type {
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
  setOcrResult: (result: OcrResult | null) => void
  setConfirmedValues: (values: ConfirmedValues | null) => void
  setPatient: (patient: PatientDetails | null) => void
  setScreening: (result: ScreeningResult | null) => void
  reset: () => void
}

export const ReportContext = createContext<ReportContextValue | null>(null)
