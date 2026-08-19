# Ledger server

Serverless API (Vercel + `@vercel/node`) in front of Neon Postgres. Replaces what Supabase
would have given for free: email/password auth (JWT), per-user data isolation (enforced in
code — see `lib/auth.ts`), the shared family food list, and a Gemini proxy that keeps the
API key server-side.

## One-time setup

1. **Neon**: create a free project at neon.tech, grab the pooled connection string
   (`postgres://...`).
2. Apply the schema:
   ```
   npm install
   DATABASE_URL="postgres://..." npm run migrate
   ```
3. **Gemini**: get a free key at https://aistudio.google.com/apikey.
4. **JWT secret**: any long random string, e.g. `openssl rand -hex 32`.
5. **Deploy to Vercel**:
   ```
   npx vercel link
   npx vercel env add DATABASE_URL
   npx vercel env add JWT_SECRET
   npx vercel env add GEMINI_API_KEY
   npx vercel --prod
   ```
6. Copy the deployed URL into the Expo app's `.env` as `EXPO_PUBLIC_API_URL`.

## Layout

- `schema.sql` — Postgres schema (see the file for why this differs slightly from the
  spec's original Supabase-flavored version: no `auth.users`, our own `users` table instead).
- `lib/auth.ts` — JWT + password hashing, and `requireUser()`, the per-request RLS stand-in.
- `lib/gemini.ts` — server-side port of `gatherRecentContext()` + the coach system prompt +
  the Gemini `generateContent` call.
- `api/**` — one file per REST endpoint, Vercel's file-based routing.
