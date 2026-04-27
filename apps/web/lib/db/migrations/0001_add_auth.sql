-- Phase 2.2: GitHub OAuth + sessions + per-install ownership.
--
-- This migration is incremental against the live Supabase schema (which
-- predates Drizzle migrations being checked in). Apply once per environment:
--
--   psql "$DATABASE_URL" -f apps/web/lib/db/migrations/0001_add_auth.sql
--
-- Or paste it into the Supabase SQL editor. Safe to re-run: every statement
-- is idempotent (IF NOT EXISTS / ON CONFLICT).

CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY,
  "github_user_id" bigint NOT NULL,
  "login" text NOT NULL,
  "avatar_url" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "last_seen_at" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_github_user_id_idx"
  ON "users" ("github_user_id");

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" text PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "expires_at" timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS "sessions_user_idx" ON "sessions" ("user_id");

ALTER TABLE "installations"
  ADD COLUMN IF NOT EXISTS "user_id" integer
    REFERENCES "users"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "installations_user_idx"
  ON "installations" ("user_id");
