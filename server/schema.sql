-- Ledger — Neon Postgres schema.
--
-- Supabase would have given us auth.users + Postgres RLS for free. Neon is Postgres only,
-- so this schema adds its own `users` table, and per-user access control (the RLS-equivalent
-- of "user_id = auth.uid()") is enforced in the API layer instead: every handler in /api
-- derives the caller's user id from their JWT (see lib/auth.ts:requireUser) and filters
-- every query by it. shared_foods is the one table that's intentionally NOT scoped to a
-- user — matching the spec's "every account is family" decision.

create extension if not exists pgcrypto;

create table users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null, -- lower(name), used for login
  display_name text not null,    -- name as typed, shown in the UI
  password_hash text not null,
  created_at timestamptz default now()
);

create table profiles (
  id uuid references users(id) on delete cascade primary key,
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
  user_id uuid references users(id) on delete cascade not null,
  date date not null,
  exercise text not null,
  machine text,
  muscle_group text,
  bodyweight boolean default false,
  sets jsonb not null, -- [{weight, reps}, ...]
  is_pr boolean default false,
  logged_at timestamptz default now()
);
create index strength_sessions_user_date_idx on strength_sessions (user_id, date);

create table runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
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
create index runs_user_date_idx on runs (user_id, date);

create table weight_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  date date not null,
  weight_lb numeric not null,
  note text,
  logged_at timestamptz default now()
);
create index weight_checkins_user_date_idx on weight_checkins (user_id, date);

-- Shared across every account in the project (not per-user) — see note above.
create table shared_foods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  serving_amount numeric not null default 100,
  serving_unit text not null default 'g' check (serving_unit in ('g','ml','piece')),
  calories numeric not null,
  protein numeric default 0,
  fiber numeric default 0,
  added_by uuid references users(id),
  created_at timestamptz default now()
);

create table food_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  date date not null,
  food_id uuid references shared_foods on delete set null,
  name text not null,
  calories numeric not null,
  protein numeric default 0,
  fiber numeric default 0,
  logged_amount numeric,
  logged_unit text,
  meal text check (meal in ('breakfast','lunch','dinner','snack')),
  logged_at timestamptz default now()
);
create index food_log_user_date_idx on food_log (user_id, date);

create table diet_plans (
  user_id uuid references users(id) on delete cascade primary key,
  plan_json jsonb not null, -- {days: [{label, meals: [{meal, items: [{name, calories, protein, fiber}]}]}]}
  saved_at timestamptz default now()
);
