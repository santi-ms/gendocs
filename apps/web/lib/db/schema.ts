import { sql } from "drizzle-orm";
import {
  bigint,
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
