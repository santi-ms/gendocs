-- Phase 2.3: Plans (Free/Pro/Max), redemption codes, monthly usage capacity,
-- per-repo doc profile, and admin flag.
--
-- Apply once per environment:
--   psql "$DATABASE_URL" -f apps/web/lib/db/migrations/0003_plans_and_usage.sql
-- Re-running is safe — every statement is gated on existence.

-- ── users: plan / plan_updated_at / is_admin ────────────────────────────────

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "plan" text NOT NULL DEFAULT 'free';

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "plan_updated_at" timestamptz;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "is_admin" boolean NOT NULL DEFAULT false;

-- ── repos: doc_profile / over_limit ─────────────────────────────────────────

ALTER TABLE "repos"
  ADD COLUMN IF NOT EXISTS "doc_profile" text NOT NULL DEFAULT 'standard';

ALTER TABLE "repos"
  ADD COLUMN IF NOT EXISTS "over_limit" boolean NOT NULL DEFAULT false;

-- ── redemption_codes ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "redemption_codes" (
  "id" serial PRIMARY KEY,
  "code" text NOT NULL,
  "grants_plan" text NOT NULL,
  "max_uses" integer NOT NULL DEFAULT 1,
  "uses_count" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "created_by_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "redemption_codes_code_idx"
  ON "redemption_codes" ("code");

-- ── redemptions ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "redemptions" (
  "id" serial PRIMARY KEY,
  "code_id" integer NOT NULL REFERENCES "redemption_codes"("id") ON DELETE CASCADE,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "redeemed_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "redemptions_code_user_idx"
  ON "redemptions" ("code_id", "user_id");

CREATE INDEX IF NOT EXISTS "redemptions_user_idx"
  ON "redemptions" ("user_id");

-- ── usage_periods ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "usage_periods" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "period_start" timestamptz NOT NULL,
  "period_end" timestamptz NOT NULL,
  "cost_usd_accumulated" double precision NOT NULL DEFAULT 0,
  "jobs_count" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "usage_periods_user_period_idx"
  ON "usage_periods" ("user_id", "period_start");
