import type {
  ConfirmedValues,
  OcrResult,
  PatientDetails,
  ScreeningResult,
} from "../types/ocr"
import { mockOcrResult, mockScreeningResult, type DemoPreset } from "./mock"

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "")

/** Mock mode is the default until the backend exists. Set VITE_USE_MOCK=false to disable. */
export const isMockMode = import.meta.env.VITE_USE_MOCK !== "false"

export class ApiError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function errorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>
    if (typeof record.message === "string" && record.message) {
      return record.message
    }
    if (typeof record.detail === "string" && record.detail) {
      return record.detail
    }
  }
  return fallback
}

/**
 * POST /ocr/extract — uploads the report and returns the parsed parameters.
 */
export async function extractReport(
  file: File,
  preset: DemoPreset = "standard",
): Promise<OcrResult> {
  if (isMockMode) {
    await delay(900)
    return mockOcrResult(file.name, preset)
  }

  const body = new FormData()
  body.append("file", file)

  let response: Response
  try {
    response = await fetch(`${API_BASE}/ocr/extract`, {
      method: "POST",
      body,
    })
  } catch {
    throw new ApiError(
      "Could not reach the extraction service. Check that the backend is running.",
    )
  }

  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, "The report could not be processed."),
      response.status,
    )
  }
  return payload as OcrResult
}

/**
 * POST /screening — sends the user-confirmed values and patient context.
 */
export async function runScreening(
  values: ConfirmedValues,
  patient: PatientDetails,
): Promise<ScreeningResult> {
  if (isMockMode) {
    await delay(750)
    return mockScreeningResult(values, patient)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE}/screening`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values, patient }),
    })
  } catch {
    throw new ApiError(
      "Could not reach the screening service. Check that the backend is running.",
    )
  }

  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, "Screening could not be completed."),
      response.status,
    )
  }
  return payload as ScreeningResult
}
