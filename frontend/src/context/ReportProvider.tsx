import { useState } from "react"
import type { ReactNode } from "react"
import { SAMPLE_CLINICIAN_CASES } from "../lib/mock"
import { ReportContext } from "./report-context"
import type {
  ClinicianCaseRecord,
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
  const [cases, setCases] = useState<ClinicianCaseRecord[]>(() =>
    SAMPLE_CLINICIAN_CASES,
  )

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

  function saveCurrentToDashboard(): string | null {
    if (!confirmedValues || !patient || !screening) return null
    const id = `HS-SES-${String(cases.length + 1).padStart(3, "0")}`
    const sourceType =
      ocrResult?.source.file_type === "manual" ? "manual_entry" : "ocr_upload"
    const nextCase: ClinicianCaseRecord = {
      id,
      label: `Session Screening #${cases.length + 1}`,
      timestamp: "Current session · just now",
      sourceType,
      isSessionRecord: true,
      reviewStatus: "pending",
      patient,
      values: confirmedValues,
      screening,
      notes: "",
      history: [
        {
          date: "Current",
          hb: confirmedValues.haemoglobin.value,
          mcv: confirmedValues.mcv.value,
        },
      ],
    }
    setCases((prev) => [nextCase, ...prev])
    return id
  }

  function updateCaseNote(caseId: string, notes: string) {
    setCases((prev) =>
      prev.map((item) => (item.id === caseId ? { ...item, notes } : item)),
    )
  }

  function toggleCaseReviewed(caseId: string) {
    setCases((prev) =>
      prev.map((item) =>
        item.id === caseId
          ? {
              ...item,
              reviewStatus:
                item.reviewStatus === "reviewed" ? "pending" : "reviewed",
            }
          : item,
      ),
    )
  }

  return (
    <ReportContext.Provider
      value={{
        ocrResult,
        confirmedValues,
        patient,
        screening,
        cases,
        setOcrResult: updateOcrResult,
        setConfirmedValues: updateConfirmedValues,
        setPatient,
        setScreening,
        saveCurrentToDashboard,
        updateCaseNote,
        toggleCaseReviewed,
        reset,
      }}
    >
      {children}
    </ReportContext.Provider>
  )
}
