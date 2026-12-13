import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from "lucide-react"
import { useRef, useState } from "react"
import type { FormEvent } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import HudFrame from "../components/HudFrame"
import { useReport } from "../context/useReport"
import { runScreening } from "../lib/api"
import { formatNumber } from "../lib/format"
import { PARAMETER_KEYS, PARAMETER_META } from "../types/ocr"
import type {
  ConfirmedValues,
  PatientDetails,
  Sex,
  SmokingStatus,
} from "../types/ocr"

interface FormErrors {
  age?: string
  sex?: string
  altitude?: string
}

const SMOKING_OPTIONS: Array<{ value: SmokingStatus; label: string }> = [
  { value: "never", label: "Never smoked" },
  { value: "former", label: "Former smoker" },
  { value: "current", label: "Current smoker" },
]

export default function PatientPage() {
  const { confirmedValues } = useReport()

  if (!confirmedValues) {
    return <Navigate to="/review" replace />
  }

  return <PatientForm values={confirmedValues} />
}

function PatientForm({ values }: { values: ConfirmedValues }) {
  const navigate = useNavigate()
  const { setPatient, setScreening } = useReport()

  const [age, setAge] = useState("")
  const [sex, setSex] = useState<Sex | "">("")
  const [pregnant, setPregnant] = useState(false)
  const [smoking, setSmoking] = useState<SmokingStatus>("never")
  const [altitude, setAltitude] = useState("")
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const errorSummaryRef = useRef<HTMLDivElement>(null)

  function validateAge(raw: string): string | undefined {
    const ageValue = Number(raw)
    if (
      !raw.trim() ||
      !Number.isFinite(ageValue) ||
      ageValue < 5 ||
      ageValue > 120
    ) {
      return "Enter an age between 5 and 120."
    }
    return undefined
  }

  function validateAltitude(raw: string): string | undefined {
    const altitudeValue = raw.trim() === "" ? 0 : Number(raw)
    if (
      !Number.isFinite(altitudeValue) ||
      altitudeValue < 0 ||
      altitudeValue > 6000
    ) {
      return "Enter an altitude between 0 and 6,000 m."
    }
    return undefined
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextErrors: FormErrors = {}
    const ageErr = validateAge(age)
    if (ageErr) nextErrors.age = ageErr
    if (sex !== "male" && sex !== "female") {
      nextErrors.sex = "Select biological sex."
    }
    const altErr = validateAltitude(altitude)
    if (altErr) nextErrors.altitude = altErr

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError("Please check the highlighted fields before continuing.")
      window.requestAnimationFrame(() => {
        errorSummaryRef.current?.focus()
      })
      return
    }

    const patient: PatientDetails = {
      age: Math.round(Number(age)),
      sex: sex as Sex,
      pregnant: sex === "female" ? pregnant : false,
      smoking,
      altitude_m: Math.round(altitude.trim() === "" ? 0 : Number(altitude)),
    }

    setErrors({})
    setLoading(true)
    try {
      const result = await runScreening(values, patient)
      setPatient(patient)
      setScreening(result)
      navigate("/result")
    } catch (caught) {
      setFormError(
        caught instanceof Error
          ? caught.message
          : "Screening could not be completed. Please try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  const parsedAge = Number(age)
  const outsideWhoAdultBand =
    age.trim() !== "" && Number.isFinite(parsedAge) && parsedAge > 65

  return (
    <div>
      <Link
        to="/review"
        className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-wider text-[#8a8a8e] uppercase transition hover:text-[#e6e6e6]"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to extracted values
      </Link>

      <h1 className="mt-4 text-2xl font-normal tracking-[-0.03em] text-[#e6e6e6] sm:text-4xl">
        Patient context
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[#c4c4c4]">
        WHO 2024 haemoglobin thresholds depend on age, sex, pregnancy status,
        smoking history, and residence altitude. Context stays in this browser
        session only.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <HudFrame solid className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} noValidate>
            <div>
              <label
                htmlFor="age"
                className="block text-sm font-semibold text-[#e6e6e6]"
              >
                Age <span className="font-mono text-xs font-normal text-[#8a8a8e]">(years, 5–120)</span>
              </label>
              <input
                id="age"
                name="age"
                type="text"
                inputMode="numeric"
                required
                value={age}
                onBlur={() => {
                  const err = validateAge(age)
                  if (err) setErrors((prev) => ({ ...prev, age: err }))
                }}
                onChange={(event) => {
                  setAge(event.target.value)
                  setFormError(null)
                  setErrors((prev) => ({ ...prev, age: undefined }))
                }}
                aria-invalid={Boolean(errors.age)}
                aria-describedby={errors.age ? "age-error" : "age-help"}
                placeholder="e.g. 34"
                className={`mt-2 w-full border bg-black/60 px-3 py-2.5 font-mono text-sm text-[#e6e6e6] tabular-nums outline-none transition focus:ring-2 focus:ring-[#ff4d00]/25 sm:max-w-[200px] ${
                  errors.age
                    ? "border-[#ff4d00]"
                    : "border-[rgba(230,230,230,0.18)] focus:border-[#ff4d00]"
                }`}
              />
              <p id="age-help" className="mt-1.5 font-mono text-[11px] text-[#8a8a8e]">
                Prototype WHO 2024 table covers ages 5–65; ages above 65 route to
                clinician review.
              </p>
              {outsideWhoAdultBand && (
                <p className="mt-1.5 font-mono text-[11px] text-[#fbbf24]">
                  Note: Age &gt; 65 is outside the prototype WHO 2024 table band.
                </p>
              )}
              {errors.age && (
                <p
                  id="age-error"
                  className="mt-1.5 font-mono text-xs font-medium text-[#ff8a3d]"
                >
                  {errors.age}
                </p>
              )}
            </div>

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-[#e6e6e6]">
                Biological sex
              </legend>
              <div className="mt-2 grid max-w-[340px] grid-cols-2 gap-3">
                {(["female", "male"] as const).map((option) => (
                  <label
                    key={option}
                    className={`cursor-pointer border px-3 py-2.5 text-center font-mono text-xs font-semibold tracking-wider uppercase transition focus-within:ring-2 focus-within:ring-[#ff4d00]/40 ${
                      sex === option
                        ? "border-[#ff4d00] bg-[rgba(255,77,0,0.14)] text-[#fff1e2]"
                        : "border-[rgba(230,230,230,0.16)] bg-black/40 text-[#c4c4c4] hover:border-[rgba(230,230,230,0.34)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sex"
                      value={option}
                      checked={sex === option}
                      onChange={() => {
                        setSex(option)
                        if (option === "male") setPregnant(false)
                        setFormError(null)
                        setErrors((previous) => ({
                          ...previous,
                          sex: undefined,
                        }))
                      }}
                      className="sr-only"
                    />
                    {option}
                  </label>
                ))}
              </div>
              {errors.sex && (
                <p className="mt-1.5 font-mono text-xs font-medium text-[#ff8a3d]">
                  {errors.sex}
                </p>
              )}
            </fieldset>

            {sex === "female" && (
              <label className="mt-5 flex cursor-pointer items-start gap-3 border border-[rgba(230,230,230,0.14)] bg-black/40 p-3.5">
                <input
                  type="checkbox"
                  name="pregnant"
                  checked={pregnant}
                  onChange={(event) => setPregnant(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#ff4d00]"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#e6e6e6]">
                    Currently pregnant
                  </span>
                  <span className="mt-0.5 block text-xs text-[#8a8a8e]">
                    Trimester-specific WHO thresholds require direct clinical
                    review in this prototype.
                  </span>
                </span>
              </label>
            )}

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-[#e6e6e6]">
                Smoking status
              </legend>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {SMOKING_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`cursor-pointer border px-3 py-2.5 text-center font-mono text-xs font-semibold transition focus-within:ring-2 focus-within:ring-[#ff4d00]/40 ${
                      smoking === option.value
                        ? "border-[#ff4d00] bg-[rgba(255,77,0,0.14)] text-[#fff1e2]"
                        : "border-[rgba(230,230,230,0.16)] bg-black/40 text-[#c4c4c4] hover:border-[rgba(230,230,230,0.34)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="smoking"
                      value={option.value}
                      checked={smoking === option.value}
                      onChange={() => setSmoking(option.value)}
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-6">
              <label
                htmlFor="altitude"
                className="block text-sm font-semibold text-[#e6e6e6]"
              >
                Altitude of residence{" "}
                <span className="font-mono text-xs font-normal text-[#8a8a8e]">
                  (metres above sea level)
                </span>
              </label>
              <input
                id="altitude"
                name="altitude"
                type="text"
                inputMode="numeric"
                value={altitude}
                onBlur={() => {
                  const err = validateAltitude(altitude)
                  if (err) setErrors((prev) => ({ ...prev, altitude: err }))
                }}
                onChange={(event) => {
                  setAltitude(event.target.value)
                  setFormError(null)
                  setErrors((prev) => ({ ...prev, altitude: undefined }))
                }}
                aria-invalid={Boolean(errors.altitude)}
                aria-describedby={errors.altitude ? "altitude-error" : "altitude-help"}
                placeholder="0 (sea level)"
                className={`mt-2 w-full border bg-black/60 px-3 py-2.5 font-mono text-sm text-[#e6e6e6] tabular-nums outline-none transition focus:ring-2 focus:ring-[#ff4d00]/25 sm:max-w-[200px] ${
                  errors.altitude
                    ? "border-[#ff4d00]"
                    : "border-[rgba(230,230,230,0.18)] focus:border-[#ff4d00]"
                }`}
              />
              <p
                id="altitude-help"
                className="mt-1.5 font-mono text-[11px] text-[#8a8a8e]"
              >
                Leave blank if unknown or at sea level (0 m).
              </p>
              {errors.altitude && (
                <p
                  id="altitude-error"
                  className="mt-1.5 font-mono text-xs font-medium text-[#ff8a3d]"
                >
                  {errors.altitude}
                </p>
              )}
            </div>

            {formError && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                role="alert"
                className="mt-5 flex items-start gap-2.5 border border-[rgba(255,77,0,0.5)] bg-[rgba(255,77,0,0.12)] p-3.5 text-sm text-[#ffd5c2] focus:outline-none"
              >
                <AlertTriangle
                  size={17}
                  className="mt-0.5 shrink-0 text-[#ff4d00]"
                  aria-hidden="true"
                />
                <p>{formError}</p>
              </div>
            )}

            <div className="mt-7 ember-btn-wrap">
              <span className="ember-btn-glow" aria-hidden="true" />
              <button
                type="submit"
                disabled={loading}
                className="ember-btn w-full px-6 py-3 font-mono text-xs font-semibold tracking-wider uppercase sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={15}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Running screening…
                  </>
                ) : (
                  <>
                    Run screening analysis
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </HudFrame>

        <aside className="space-y-4">
          <HudFrame solid className="p-5">
            <div className="flex items-center justify-between border-b border-[rgba(230,230,230,0.08)] pb-3">
              <h2 className="font-mono text-xs font-semibold tracking-wider text-[#e6e6e6] uppercase">
                Confirmed CBC Vector
              </h2>
              <span className="font-mono text-[10px] text-[#7dd6a2] uppercase">
                9 / 9 Verified
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-1 gap-y-2.5 text-sm">
              {PARAMETER_KEYS.map((key) => (
                <div
                  key={key}
                  className="flex items-baseline justify-between gap-3 border-b border-[rgba(230,230,230,0.06)] pb-2 last:border-0"
                >
                  <dt className="font-mono text-xs text-[#8a8a8e]">
                    {PARAMETER_META[key].short}
                  </dt>
                  <dd className="font-mono font-semibold text-[#e6e6e6] tabular-nums">
                    {formatNumber(values[key].value)}{" "}
                    <span className="text-xs font-normal text-[#8a8a8e]">
                      {values[key].unit}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </HudFrame>

          <HudFrame className="border-[rgba(255,77,0,0.28)] bg-[rgba(255,77,0,0.06)] p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={17}
                className="mt-0.5 shrink-0 text-[#ff8a3d]"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-[#c4c4c4]">
                Screening output is decision support only. It does not replace a
                clinician's assessment or the original laboratory report.
              </p>
            </div>
          </HudFrame>
        </aside>
      </div>
    </div>
  )
}
