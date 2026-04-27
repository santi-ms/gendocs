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
 * GitHub App installation. Created when the user installs the App on their
 * account/org, removed when they uninstall.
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
    createdAt: timestamp("created_at").notNull().defaultNow(),
    /** When the user uninstalls the App. NULL while active. */
    uninstalledAt: timestamp("uninstalled_at"),
  },
  (t) => ({
    githubIdIdx: uniqueIndex("installations_github_id_idx").on(t.githubInstallationId),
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
    disconnectedAt: timestamp("disconnected_at"),
    connectedAt: timestamp("connected_at").notNull().defaultNow(),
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
    startedAt: timestamp("started_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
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

export type Installation = typeof installations.$inferSelect;
export type NewInstallation = typeof installations.$inferInsert;
export type Repo = typeof repos.$inferSelect;
export type NewRepo = typeof repos.$inferInsert;
export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
