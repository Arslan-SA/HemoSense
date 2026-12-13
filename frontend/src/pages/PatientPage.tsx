import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    if (sex !== "male" && sex !== "female") {
      setErrors({ sex: "Select an option." })
      setFormError("Please check the highlighted fields.")
      return
    }

    const nextErrors: FormErrors = {}
    const ageValue = Number(age)
    if (
      !age.trim() ||
      !Number.isFinite(ageValue) ||
      ageValue < 5 ||
      ageValue > 120
    ) {
      nextErrors.age = "Enter an age between 5 and 120."
    }

    const altitudeValue = altitude.trim() === "" ? 0 : Number(altitude)
    if (
      !Number.isFinite(altitudeValue) ||
      altitudeValue < 0 ||
      altitudeValue > 6000
    ) {
      nextErrors.altitude = "Enter an altitude between 0 and 6,000 m."
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError("Please check the highlighted fields.")
      return
    }

    const patient: PatientDetails = {
      age: Math.round(ageValue),
      sex,
      pregnant: sex === "female" ? pregnant : false,
      smoking,
      altitude_m: Math.round(altitudeValue),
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

  return (
    <div>
      <Link
        to="/review"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to extracted values
      </Link>

      <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
        Patient context
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        These details are combined with your confirmed values when requesting
        screening support. They stay in this browser session.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div>
            <label
              htmlFor="age"
              className="block text-sm font-medium text-slate-800"
            >
              Age
            </label>
            <input
              id="age"
              type="number"
              min={5}
              max={120}
              inputMode="numeric"
              value={age}
              onChange={(event) => setAge(event.target.value)}
              aria-invalid={Boolean(errors.age)}
              placeholder="e.g. 34"
              className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 focus:ring-teal-500/25 sm:max-w-[180px] ${
                errors.age
                  ? "border-red-300 focus:border-red-500"
                  : "border-slate-200 focus:border-teal-500"
              }`}
            />
            {errors.age && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {errors.age}
              </p>
            )}
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-slate-800">Sex</legend>
            <div className="mt-1.5 grid max-w-[320px] grid-cols-2 gap-3">
              {(["female", "male"] as const).map((option) => (
                <label
                  key={option}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-medium capitalize transition focus-within:ring-2 focus-within:ring-teal-500/40 ${
                    sex === option
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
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
              <p className="mt-1 text-xs font-medium text-red-600">
                {errors.sex}
              </p>
            )}
          </fieldset>

          {sex === "female" && (
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <input
                type="checkbox"
                checked={pregnant}
                onChange={(event) => setPregnant(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                <span className="block text-sm font-medium text-slate-800">
                  Currently pregnant
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  Used by the screening service when applicable.
                </span>
              </span>
            </label>
          )}

          <div className="mt-5">
            <label
              htmlFor="smoking"
              className="block text-sm font-medium text-slate-800"
            >
              Smoking status
            </label>
            <select
              id="smoking"
              value={smoking}
              onChange={(event) =>
                setSmoking(event.target.value as SmokingStatus)
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/25 sm:max-w-[260px]"
            >
              <option value="never">Never smoked</option>
              <option value="former">Former smoker</option>
              <option value="current">Current smoker</option>
            </select>
          </div>

          <div className="mt-5">
            <label
              htmlFor="altitude"
              className="block text-sm font-medium text-slate-800"
            >
              Altitude of residence{" "}
              <span className="font-normal text-slate-400">(metres)</span>
            </label>
            <input
              id="altitude"
              type="number"
              min={0}
              max={6000}
              inputMode="numeric"
              value={altitude}
              onChange={(event) => setAltitude(event.target.value)}
              aria-invalid={Boolean(errors.altitude)}
              placeholder="e.g. 1200"
              className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 focus:ring-teal-500/25 sm:max-w-[180px] ${
                errors.altitude
                  ? "border-red-300 focus:border-red-500"
                  : "border-slate-200 focus:border-teal-500"
              }`}
            />
            <p className="mt-1 text-xs text-slate-500">
              Leave blank if unknown or at sea level.
            </p>
            {errors.altitude && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {errors.altitude}
              </p>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertTriangle
                size={17}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p>{formError}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Running screening…
              </>
            ) : (
              <>
                Continue to screening
                <ArrowRight size={17} aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Confirmed values
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-x-5 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-1">
              {PARAMETER_KEYS.map((key) => (
                <div
                  key={key}
                  className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2 last:border-0"
                >
                  <dt className="text-xs text-slate-500">
                    {PARAMETER_META[key].short}
                  </dt>
                  <dd className="font-medium text-slate-900">
                    {formatNumber(values[key].value)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      {values[key].unit}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={17}
                className="mt-0.5 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-teal-800">
                Screening output is decision support only. It does not replace a
                clinician's assessment or the original laboratory report.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
