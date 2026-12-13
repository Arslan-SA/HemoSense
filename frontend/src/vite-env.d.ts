/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the HemoSense backend, e.g. http://localhost:8000 */
  readonly VITE_API_BASE_URL?: string
  /** Set to "false" to call the real backend instead of the mock. */
  readonly VITE_USE_MOCK?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
