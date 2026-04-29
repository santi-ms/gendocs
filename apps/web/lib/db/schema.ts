import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const planTiers = ["free", "pro", "max"] as const;
export type PlanTier = (typeof planTiers)[number];

/**
 * Authenticated end-user. One row per GitHub account that ever signed in.
 * `githubUserId` is the stable numeric ID from GitHub; `login` is cached
 * for display and can change (handles get renamed).
 */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    githubUserId: bigint("github_user_id", { mode: "number" }).notNull(),
    login: text("login").notNull(),
    avatarUrl: text("avatar_url"),
    /**
     * Primary verified email from GitHub. NULL when the user hasn't granted
     * `user:email` scope or the OAuth call to /user/emails failed. Used by
     * notifications (e.g. PR opened); features that need it must no-op when
     * absent.
     */
    email: text("email"),
    /** Soft toggle for transactional emails. Default true. */
    emailNotifications: boolean("email_notifications").notNull().default(true),
    plan: text("plan", { enum: planTiers }).notNull().default("free"),
    planUpdatedAt: timestamp("plan_updated_at", { withTimezone: true }),
    isAdmin: boolean("is_admin").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    githubUserIdIdx: uniqueIndex("users_github_user_id_idx").on(t.githubUserId),
  }),
);

/**
 * Browser session. `id` is the random token stored in the `gendocs_session`
 * cookie (httpOnly, Secure, SameSite=Lax). Rows are pruned on logout or
 * lazily on lookup when expired.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    userIdx: index("sessions_user_idx").on(t.userId),
  }),
);

/**
 * GitHub App installation. Created when the user installs the App on their
 * account/org, removed when they uninstall.
 *
 * `userId` is set when an authenticated user claims the install (either by
 * installing-while-logged-in, or via post-hoc self-claim when their GitHub
 * login matches `accountLogin`). NULL means orphan — only legacy rows from
 * pre-auth installs should ever be in that state in production.
 */
export const installations = pgTable(
  "installations",
  {
    id: serial("id").primaryKey(),
    /** GitHub's numeric installation ID — unique across our App. */
    githubInstallationId: bigint("github_installation_id", { mode: "number" }).notNull(),
    /** "santi-ms", or the org login the App was installed on. */
    accountLogin: text("account_login").notNull(),
    /** "User" | "Organization" — taken from the installation event. */
    accountType: text("account_type").notNull(),
    /** Owner of this install. Nullable to grandfather pre-auth installs. */
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the user uninstalls the App. NULL while active. */
    uninstalledAt: timestamp("uninstalled_at", { withTimezone: true }),
  },
  (t) => ({
    githubIdIdx: uniqueIndex("installations_github_id_idx").on(t.githubInstallationId),
    userIdx: index("installations_user_idx").on(t.userId),
  }),
);

/**
 * A repo connected to gendocs through a given installation. Many repos per
 * installation when the user grants access to multiple.
 */
export const repoLanguages = ["auto", "en", "es", "pt"] as const;
export type RepoLanguage = (typeof repoLanguages)[number];

export const docProfiles = ["minimal", "basic", "standard", "detailed"] as const;
export type DocProfile = (typeof docProfiles)[number];

export const repos = pgTable(
  "repos",
  {
    id: serial("id").primaryKey(),
    installationId: integer("installation_id")
      .notNull()
      .references(() => installations.id, { onDelete: "cascade" }),
    /** "santi-ms/DocuLex" */
    fullName: text("full_name").notNull(),
    defaultBranch: text("default_branch").notNull().default("main"),
    /**
     * Doc output language. `auto` = detect from README on first run.
     * Resolved to a concrete value (`en`/`es`/`pt`) once detected.
     */
    language: text("language", { enum: repoLanguages }).notNull().default("auto"),
    /**
     * Documentation depth profile. Drives how many pages the runner emits and
     * which prompt variant it uses. Default `standard` matches pre-profile
     * behavior; `minimal`/`basic` keep Free-tier costs low, `detailed` adds
     * architecture + ADR pages and is meant for paid tiers.
     */
    docProfile: text("doc_profile", { enum: docProfiles }).notNull().default("standard"),
    /**
     * True when this repo connected after the user already hit their plan's
     * `repos` limit. Webhook flags it so we don't run jobs for it; the row
     * stays around so we can re-enable on upgrade.
     */
    overLimit: boolean("over_limit").notNull().default(false),
    /**
     * User-initiated pause: skip jobs for this repo without disconnecting
     * from GitHub. NULL while active. Set + cleared via the repo detail page.
     */
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    /** Set when the user removes access to this repo. NULL while active. */
    disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    fullNameIdx: uniqueIndex("repos_full_name_idx").on(t.fullName),
    installationIdx: index("repos_installation_idx").on(t.installationId),
  }),
);

export const jobKinds = ["init", "update"] as const;
export type JobKind = (typeof jobKinds)[number];

export const jobStatuses = ["queued", "running", "succeeded", "failed", "skipped"] as const;
export type JobStatus = (typeof jobStatuses)[number];

/**
 * One row per Inngest function run. Captures the lifecycle of a doc-update job
 * so the dashboard can show a real history (PRs opened, tokens, cost, errors).
 */
export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    repoId: integer("repo_id")
      .notNull()
      .references(() => repos.id, { onDelete: "cascade" }),
    /** Inngest run ID (e.g. "01KQ..."). Unique. */
    inngestRunId: text("inngest_run_id").notNull(),
    kind: text("kind", { enum: jobKinds }).notNull(),
    status: text("status", { enum: jobStatuses }).notNull().default("queued"),
    fromSha: text("from_sha"),
    toSha: text("to_sha"),
    /** Set when the run produces a PR. */
    prNumber: integer("pr_number"),
    prUrl: text("pr_url"),
    /** Aggregate token usage (input + output). */
    tokensUsed: integer("tokens_used"),
    cacheReadTokens: integer("cache_read_tokens"),
    costUsd: doublePrecision("cost_usd"),
    /** Free-text reason when status=skipped (e.g. "no doc changes"). */
    skipReason: text("skip_reason"),
    /** Captured stack/message when status=failed. */
    error: jsonb("error"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => ({
    inngestRunIdx: uniqueIndex("jobs_inngest_run_idx").on(t.inngestRunId),
    repoCreatedIdx: index("jobs_repo_created_idx").on(t.repoId, t.startedAt),
  }),
);

/**
 * One-shot redeemable codes that grant a plan. Created from the admin panel
 * (or seeded via SQL) and consumed by the user via /api/me/redeem-code.
 */
export const redemptionCodes = pgTable(
  "redemption_codes",
  {
    id: serial("id").primaryKey(),
    /** Human-friendly code, e.g. `PRO-LAUNCH-AB12`. Case-insensitive lookup. */
    code: text("code").notNull(),
    /** Plan granted on successful redemption. */
    grantsPlan: text("grants_plan", { enum: planTiers }).notNull(),
    /** How many users may redeem this code total. */
    maxUses: integer("max_uses").notNull().default(1),
    /** Bumped on each successful redemption. */
    usesCount: integer("uses_count").notNull().default(0),
    /** NULL = no expiry. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Admin who created the code; nullable to grandfather seed scripts. */
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (t) => ({
    codeIdx: uniqueIndex("redemption_codes_code_idx").on(t.code),
  }),
);

/**
 * Audit row: which user redeemed which code and when. The UNIQUE constraint
 * on `(code_id, user_id)` is what stops a single user from cashing the same
 * code twice (even on a multi-use code).
 */
export const redemptions = pgTable(
  "redemptions",
  {
    id: serial("id").primaryKey(),
    codeId: integer("code_id")
      .notNull()
      .references(() => redemptionCodes.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    codeUserIdx: uniqueIndex("redemptions_code_user_idx").on(t.codeId, t.userId),
    userIdx: index("redemptions_user_idx").on(t.userId),
  }),
);

/**
 * Per-user monthly billing-style window. One row per (user, periodStart).
 * Job completion handlers add to `costUsdAccumulated`; the plan-capacity
 * gate reads it before enqueueing. Lazily upserted on first read of the
 * current month — no cron required.
 */
export const usagePeriods = pgTable(
  "usage_periods",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** First instant of the month, UTC. Used as the period key. */
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    /** First instant of the next month, UTC. Convenience for resetsAt UI. */
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    costUsdAccumulated: doublePrecision("cost_usd_accumulated").notNull().default(0),
    jobsCount: integer("jobs_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userPeriodIdx: uniqueIndex("usage_periods_user_period_idx").on(t.userId, t.periodStart),
  }),
);

/**
 * Audit + rate-limiter substrate for /api/me/redeem-code. One row per
 * attempt — successful or not — so we can throttle brute-force enumeration
 * of code space. The redeem endpoint counts recent failed rows in a
 * rolling window before processing. Keep TTL short (no need to retain
 * forever) — periodic cleanup can prune older than 24h.
 */
export const redemptionAttempts = pgTable(
  "redemption_attempts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Truncated/normalized code text the user submitted. */
    codeAttempted: text("code_attempted").notNull(),
    succeeded: boolean("succeeded").notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userTimeIdx: index("redemption_attempts_user_time_idx").on(
      t.userId,
      t.attemptedAt,
    ),
  }),
);

/**
 * Helpful aggregates exposed via raw SQL when needed (e.g. dashboard metrics).
 * Kept as a string so we don't have to maintain a typed builder for it yet.
 */
export const dashboardCountsSql = sql<number>`coalesce(count(*), 0)`;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Installation = typeof installations.$inferSelect;
export type NewInstallation = typeof installations.$inferInsert;
export type Repo = typeof repos.$inferSelect;
export type NewRepo = typeof repos.$inferInsert;
export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
export type RedemptionCode = typeof redemptionCodes.$inferSelect;
export type NewRedemptionCode = typeof redemptionCodes.$inferInsert;
export type Redemption = typeof redemptions.$inferSelect;
export type UsagePeriod = typeof usagePeriods.$inferSelect;
