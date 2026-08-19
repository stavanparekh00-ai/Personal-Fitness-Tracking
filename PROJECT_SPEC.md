# Ledger — Fitness & Nutrition Tracker
## Handoff spec for Claude Code

This document describes a working React web prototype (attached: `fitness-tracker-reference.jsx`) that needs to be rebuilt as a real, installable mobile app. The prototype runs inside an AI chat sandbox with a fake storage API — none of that persists or works outside the sandbox. This spec describes the real architecture to build instead.

**Everything in this stack must be free tier, permanently, with no credit card requirement and no trial period that expires.**

## Working mode: build autonomously

The person handing you this spec wants minimal participation — they'll check the finished app at the end, not review each step. This changes how you should operate:

- **Every decision in this document is final.** Where the spec gives a choice or a default, take it — don't ask the person to confirm it.
- **Don't pause to ask permission** between build stages. Work through the build order in section 8 end-to-end in one continuous effort, verifying each stage yourself (run it, check for errors, fix them) before moving to the next.
- **The only times to actually stop and ask the person something:**
  1. You need a credential only they have (Supabase project URL/keys, Gemini API key) — ask for exactly that, nothing else, and continue immediately once given.
  2. You hit a genuine blocker with no reasonable default (e.g. a free-tier limit that makes a required feature impossible) — explain the blocker and one or two options concisely.
  3. The build is complete and ready for them to test.
- **For any other ambiguity** (naming, minor UX judgment calls, exact copy text, error message wording, folder structure, etc.) — decide it yourself using your best judgment and the design language already established in the reference file. Leave a short code comment if the choice is non-obvious, but don't interrupt the build to ask.
- **Self-verify before declaring done.** Run the app, exercise each screen yourself (sign up, log a workout, log food, open the coach), and fix what's broken, rather than handing back something untested.

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| App framework | **Expo (React Native)**, managed workflow | Free, real iOS+Android app, reuses React knowledge from the prototype |
| Backend | **Supabase** free tier | Postgres + Auth + Row Level Security in one free service |
| AI Coach | **Google Gemini API** (`gemini-2.0-flash`), free tier | Real free tier with generous daily limits, no card required |
| Push notifications | **Expo Push Notifications** | Free, built into Expo |
| Build/distribution | **EAS (Expo Application Services)** free tier | Enough free builds/month for personal + family use; see section 8 for the final distribution decision (direct APK for Android, Expo Go/dev build for iOS) |
| State management | React Context + hooks (matches prototype patterns) | No need for Redux/Zustand at this scale |

No paid service should ever be required for the app to function. If a feature can't be done for free (e.g. Apple Developer Program costs $99/year for App Store distribution), flag it in code comments rather than silently depending on it — TestFlight/sideloading avoids this entirely for family-only use.

---

## 2. What the reference prototype already validates

The attached `fitness-tracker-reference.jsx` is a working single-file React app (originally a Claude "artifact") that already has the full UX and logic figured out. Treat it as the source of truth for:

- All data shapes (see section 3)
- All screens and their layout/behavior (Strength, Running, Calories, Progress, Onboarding, Goals)
- The design system: dark theme, colors, typography choices (`Fraunces` serif + `JetBrains Mono` mono), spacing
- Business logic: PR detection, weekly target progress, calorie/protein/fiber target calculation (Mifflin-St Jeor formula for calories + protein at ~2g/kg + fiber at ~14g per 1000 kcal — see `calculateTargets()` in the reference file), unit conversion helpers (lb/kg, ft-in/cm)
- The AI coach's system prompt structure and the diet-plan JSON contract (note: nutrition fields are `calories`, `protein`, `fiber` only — the reference file does not track carbs or fat, by design)

**Do not redesign from scratch.** Port the logic and visual language; only the persistence layer, auth, and API calls change.

---

## 3. Data model → Supabase schema

The prototype uses a flat key-value store (`window.storage`) with these key patterns. Translate to Postgres tables:

```sql
-- Users are handled by Supabase Auth (auth.users) automatically.
-- This table extends it with app-specific profile/display data.
create table profiles (
  id uuid references auth.users primary key,
  display_name text not null,
  sex text check (sex in ('male','female')),
  age int,
  height_cm numeric,
  weight_lb numeric,
  goal_weight_lb numeric,
  activity_level text,
  weekly_strength_target int default 3,
  weekly_miles_target numeric default 10,
  calorie_target int default 2200,
  protein_target int default 150,
  fiber_target int default 30,
  onboarding_skipped boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table strength_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  date date not null,
  exercise text not null,
  machine text,
  muscle_group text,
  bodyweight boolean default false,
  sets jsonb not null, -- [{weight, reps}, ...]
  is_pr boolean default false,
  logged_at timestamptz default now()
);

create table runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  date date not null,
  distance numeric not null,
  seconds int not null,
  run_type text,
  elevation numeric default 0,
  avg_hr int,
  effort int,
  notes text,
  logged_at timestamptz default now()
);

create table weight_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  date date not null,
  weight_lb numeric not null,
  note text,
  logged_at timestamptz default now()
);

-- Shared across the whole family (not per-user). Nutrition tracked is
-- calories + protein + fiber only — no carbs/fat fields, by design.
create table shared_foods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  serving_amount numeric not null default 100, -- macros below are FOR this amount
  serving_unit text not null default 'g' check (serving_unit in ('g','ml','piece')),
  calories numeric not null,
  protein numeric default 0,
  fiber numeric default 0,
  added_by uuid references auth.users,
  created_at timestamptz default now()
);

create table food_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  date date not null,
  food_id uuid references shared_foods, -- nullable, food may have been edited/deleted since
  name text not null,
  calories numeric not null, -- already scaled to logged_amount at log time
  protein numeric default 0, -- already scaled
  fiber numeric default 0,   -- already scaled
  logged_amount numeric,     -- the actual amount the person had, e.g. 50
  logged_unit text,          -- 'g' | 'ml' | 'piece'
  meal text check (meal in ('breakfast','lunch','dinner','snack')),
  logged_at timestamptz default now()
);

create table diet_plans (
  user_id uuid references auth.users primary key,
  plan_json jsonb not null, -- {days: [{label, meals: [{meal, items: [{name, calories, protein, fiber}]}]}]}
  saved_at timestamptz default now()
);
```

### Row Level Security (critical)
- `profiles`, `strength_sessions`, `runs`, `weight_checkins`, `food_log`, `diet_plans`: RLS policy `user_id = auth.uid()` for select/insert/update/delete — **private per user**, matching the prototype's `shared: false` storage calls.
- `shared_foods`: RLS allows **select for all authenticated users**, insert/update/delete also open to all authenticated users (matching the prototype's `shared: true` family food list — anyone can add/edit/remove).

**Decision (final): `shared_foods` is open to every authenticated user in the Supabase project, not scoped to an invite-only family group.** This app is set up and distributed only to one family by the person building it (no public sign-up flow, no discovery), so every account that exists *is* the family — a separate `families`/invite-group table would add real complexity (invite codes, membership management, extra RLS joins) for no practical benefit at this scale. Do not build a family/invite system unless the person explicitly asks for one later.

---

## 4. Auth

Replace the prototype's fake name+PIN system with real **Supabase Auth**:
- Email + password sign up / log in (simplest, free, no extra config). **This is final — do not add social login, magic links, or other auth methods unless asked.**
- On first login, check if a `profiles` row exists for `auth.uid()`. If not, route to the Onboarding flow (already fully designed in the reference file) before the main app.
- Store the Supabase session with `expo-secure-store` so login persists across app restarts.

---

## 5. AI Coach — provider swap

The reference file's `CoachChat` component calls `api.anthropic.com/v1/messages` directly from the client — this only works inside the Claude sandbox (the key is injected invisibly) and **will not work** in a real deployed app, plus Claude API is not free.

**Replace with:**
1. A Supabase Edge Function (or a simple serverless function) that holds a **Gemini API key** as a server-side secret (never ship it in the app bundle).
2. The Expo app calls this Edge Function; the Edge Function calls Gemini's API (`gemini-2.0-flash`, free tier) and returns the response.
3. Port the existing system prompt construction (`gatherRecentContext()` in the reference — pulls last 7 days of strength/running/food/weight + profile targets) as-is; only the HTTP call target and request/response shape change. Gemini's request format differs from Anthropic's — adapt accordingly (see Gemini API docs for `generateContent`).
4. Port the diet-plan JSON contract (the coach appends a fenced ` ```dietplan ` block with structured meal data, which the app parses and saves) — this logic is provider-agnostic and should carry over unchanged.

Get a free Gemini API key at https://aistudio.google.com/apikey — no credit card required for the free tier.

---

## 6. Screens to build (all logic/design from reference file)

1. **Auth screen** — login/signup (replaces prototype's PIN login)
2. **Onboarding** — 3-step flow: About You (sex/age/height/weight) → Goals & Targets (goal weight, activity level, weekly strength/running targets) → Your Targets (calculated calorie/protein/fiber targets, editable)
3. **Strength tab** — log multi-exercise sessions (machine, exercise, muscle group, sets), weekly target progress hero, PR detection/badges, edit/delete every entry
4. **Running tab** — log runs (distance, time, type, elevation, HR, effort, notes), weekly mileage progress hero, edit/delete
5. **Calories tab** — daily calorie/protein/fiber hero vs. target, meal-categorized food log, shared food list (searchable, tap-to-log with an amount-picker that scales protein/fiber to the actual amount consumed, edit/delete), diet plan section (if coach has generated one) with tap-to-log items
6. **Progress tab** — sub-tabs: Training (day-by-day muscle group breakdown, PRs, streak), Goals (view/edit all targets, unit-toggle inputs), Weigh-In (weight history + trend chart)
7. **AI Coach** — floating action button, chat sheet, "Review my week" and "Build a diet plan" quick actions

Also port: the unit-toggle input pattern (`WeightInput`/`HeightInput` components in the reference — lb/kg and ft-in/cm switches stored as canonical kg/cm internally), and the `calculateTargets()` formula unchanged.

---

## 7. Explicit non-goals for v1
- No payment/subscription anything
- No Strava/GPS integration (manual entry only, matching the reference)
- No social features beyond the shared family food list
- Push notifications are a nice-to-have, not required for v1

---

## 8. Suggested build order
1. Supabase project + schema + RLS policies
2. Expo project scaffold + Supabase client + Auth screens
3. Onboarding flow + profile save
4. Strength + Running tabs (core logging loop)
5. Calories tab + shared food list
6. Progress tab (training breakdown, goals, weigh-in)
7. Gemini Edge Function + AI Coach UI
8. EAS build config, test on device via Expo Go, then internal distribution

**Distribution decision (final):** ship via **direct APK for Android** (build with `eas build --platform android --profile preview`, share the resulting file/link directly with family members to install) and **Expo Go or a development build for iOS** for now, since TestFlight requires an Apple Developer account ($99/year — a paid service, ruled out by this spec's free-tier constraint). If the person later wants proper iOS distribution to family members without them needing Expo Go, that's the point to revisit and get an Apple Developer account — don't attempt to work around this for free, and don't stop the build to ask about it now; just note it in the final summary.

## 9. If you hit a free-tier limit

If Supabase, Gemini, or EAS free-tier limits genuinely block a required feature (not just "might run low eventually" — an actual hard stop), don't silently degrade the feature or leave it half-built. Implement the feature to spec, note the limit clearly in the final summary to the person, and suggest the smallest reasonable workaround (e.g. caching, rate-limiting requests, a lighter Gemini model). Do not pause mid-build to ask about this unless the limit is blocking you from continuing at all right now.
