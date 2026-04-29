-- Phase 2.4: beta-readiness additions.
--   - users.email + users.email_notifications: capture verified email on
--     OAuth so notifications (PR opened, etc.) can be wired in.
--   - repos.paused_at: user-initiated pause without uninstalling on GitHub.
--   - redemption_attempts: rate-limit substrate for /api/me/redeem-code,
--     blocks brute-force enumeration of paid codes.
--
-- Apply:
--   psql "$DATABASE_URL" -f apps/web/lib/db/migrations/0004_email_pause_attempts.sql
-- Idempotent — safe to re-run.

-- ── users: email columns ────────────────────────────────────────────────────

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "email" text;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "email_notifications" boolean NOT NULL DEFAULT true;

-- ── repos: paused_at ────────────────────────────────────────────────────────

ALTER TABLE "repos"
  ADD COLUMN IF NOT EXISTS "paused_at" timestamptz;

-- ── redemption_attempts ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "redemption_attempts" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "code_attempted" text NOT NULL,
  "succeeded" boolean NOT NULL,
  "attempted_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "redemption_attempts_user_time_idx"
  ON "redemption_attempts" ("user_id", "attempted_at");
