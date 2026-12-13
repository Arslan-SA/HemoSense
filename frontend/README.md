# HemoSense frontend

React + TypeScript + Vite frontend for the HemoSense CBC OCR/screening flow.

## Flow

1. `/` — upload a PNG, JPG, or PDF (≤ 20 MB), or load the demo report.
2. `/review` — review/edit the nine extracted CBC values and units, inspect
   confidence and flags, then confirm. Confirmation is blocked until every
   parameter has a positive value and a unit.
3. `/patient` — add age, sex, pregnancy status (when applicable), smoking
   status, and altitude.
4. `/result` — display the screening response with the confirmed values and
   disclaimers.

Report data lives only in React state for the current session. Nothing is
written to `localStorage`.

## Run

```bash
npm install
npm run dev
```

Build and lint:

```bash
npm run build
npm run lint
```

## API mode

Mock mode is **on by default** so the UI works before the backend exists. The
mock data mirrors `ocr/output/parsed_cbc.json` and the screening response is a
fixed sample flagged `demo: true`.

Copy `.env.example` to `.env` to configure:

```bash
# Keep the mock until the API is ready
VITE_USE_MOCK=true

# FastAPI base URL, without a trailing slash
VITE_API_BASE_URL=http://localhost:8000
```

Set `VITE_USE_MOCK=false` to use the backend. All HTTP calls live in
`src/lib/api.ts`; the rest of the app consumes typed results from
`src/types/ocr.ts`.

Expected endpoints:

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| `POST` | `/ocr/extract` | `multipart/form-data` field `file` | OCR contract from `ocr/README.md` |
| `POST` | `/screening` | `{ values, patient }` | `ScreeningResult` |

If the backend uses different paths, change them only in `src/lib/api.ts`.

## Notes

- No clinical rules are implemented in React. The result screen renders whatever
  the backend/mock returns.
- The patient and result screens are guarded; reloading loses in-memory state
  and redirects to the step that owns the missing data.
- For static hosting, configure an SPA fallback to `index.html` so direct links
  such as `/review` work.
