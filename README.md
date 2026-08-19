# FitLog

Fitness & nutrition tracker, built from `PROJECT_SPEC.md` and `fitness-tracker-reference.jsx`
(original working title "Ledger" — renamed on request; `slug`/package id still say `ledger`
internally, only the display name changed).

- **`ledger/`** — the Expo (React Native) app. See `PROJECT_SPEC.md` section 6 for what
  each screen does.
- **`server/`** — the backend: Neon Postgres + a small Vercel serverless API for auth, data,
  and the Gemini-powered AI coach. See `server/README.md` for deploy steps.

## Stack (updated from the spec)

The spec originally called for Supabase. This build uses **Neon** instead, per request.
Since Neon is Postgres only (no built-in auth or edge functions the way Supabase has),
the backend adds a small serverless API to cover that gap — see `server/README.md` for
the full rationale.

| Layer | Choice |
|---|---|
| App framework | Expo (React Native), SDK 57, Expo Router |
| Database | Neon Postgres (free tier) |
| Backend API | Vercel serverless functions (free tier) — auth, CRUD, Gemini proxy |
| AI Coach | Google Gemini (`gemini-flash-lite-latest`, free tier — see `server/lib/gemini.ts` for why this differs from the spec's `gemini-2.0-flash`) |
| Auth | Name + password only (no email, per request), JWT issued by the backend, stored via `expo-secure-store` |

## Getting this running

1. Deploy the backend — see `server/README.md`.
2. In `ledger/`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the
   deployed backend URL.
3. `cd ledger && npm install && npx expo start` — scan the QR code with Expo Go, or press
   `w` for a web preview.

## Shipping an update to the installed app

The installed build has `expo-updates` baked in and is wired to the `preview` channel, so
most changes don't need a new APK:

- **JS/UI/logic-only change** (screens, styling, business logic, anything that doesn't add
  a new native package or touch `app.json`'s native config) — just run, from `ledger/`:
  ```
  eas update --branch preview --environment preview --message "what changed"
  ```
  The app picks it up automatically the next time it's opened (checks on launch).
- **Native change** (new native package, new permission, icon/splash change, app name/package
  id change) — `expo-updates` can't ship this over the air; build and reinstall a new APK:
  ```
  eas build --platform android --profile preview
  ```
