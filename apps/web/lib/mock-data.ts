import type { JobStep } from "@gendocs/core";

/**
 * Mock data for the dashboard pages until the backend is wired in.
 * Shapes intentionally match @gendocs/core types where applicable so we can
 * swap to real API responses without rewriting components.
 */

export const WORKSPACE = {
  name: "Gendocs",
  tier: "Personal Workspace",
};

export type RepoStatus = "active" | "generating" | "error" | "paused";

export interface RepoSummary {
  slug: string; // e.g. "acme/api-service"
  status: RepoStatus;
  lastPr: { ago: string; href?: string } | null;
  coverage: number; // 0..1, null if unknown
  coverageKnown: boolean;
  lastSyncSha: string;
}

export const REPOS: RepoSummary[] = [
  {
    slug: "acme/api-service",
    status: "active",
    lastPr: { ago: "2 hours ago" },
    coverage: 0.85,
    coverageKnown: true,
    lastSyncSha: "f7a2b1c",
  },
  {
    slug: "acme/web-client",
    status: "generating",
    lastPr: { ago: "5 mins ago" },
    coverage: 0.33,
    coverageKnown: false,
    lastSyncSha: "e4d9f02",
  },
  {
    slug: "acme/auth-lib",
    status: "active",
    lastPr: { ago: "Yesterday" },
    coverage: 0.98,
    coverageKnown: true,
    lastSyncSha: "a1b2c3d",
  },
  {
    slug: "acme/legacy-crm",
    status: "error",
    lastPr: { ago: "3 days ago" },
    coverage: 0.32,
    coverageKnown: true,
    lastSyncSha: "88f9e1a",
  },
  {
    slug: "acme/sandbox-env",
    status: "paused",
    lastPr: { ago: "2 weeks ago" },
    coverage: 0.15,
    coverageKnown: true,
    lastSyncSha: "c5b4a39",
  },
];

export type JobOutcome =
  | { kind: "pr"; number: number }
  | { kind: "no-changes" }
  | { kind: "failed"; reason: string };

export interface JobSummary {
  id: string; // short id like "8f2d9a1"
  triggerSha: string;
  triggerMessage: string;
  ago: string;
  /**
   * For each step in JOB_STEPS_IN_ORDER, indicate progress for the mini stepper.
   * "ok" | "active" | "failed" | "pending"
   */
  segments: ("ok" | "active" | "failed" | "pending")[];
  outcome: JobOutcome;
  durationLabel: string;
  tokensLabel: string;
  costLabel: string;
}

export const REPO_JOBS: Record<string, JobSummary[]> = {
  "acme/api-service": [
    {
      id: "8f2d9a1",
      triggerSha: "7a2f9c1",
      triggerMessage: "feat: implement oauth2 token rotation in core auth module",
      ago: "12m ago",
      segments: Array(9).fill("ok"),
      outcome: { kind: "pr", number: 1042 },
      durationLabel: "42s",
      tokensLabel: "18.2k",
      costLabel: "~$0.08",
    },
    {
      id: "9d4f1c2",
      triggerSha: "b3d8e42",
      triggerMessage: "fix: typo in local development environment variables",
      ago: "2h ago",
      segments: Array(9).fill("ok"),
      outcome: { kind: "no-changes" },
      durationLabel: "4s",
      tokensLabel: "1.1k",
      costLabel: "<$0.01",
    },
    {
      id: "5a6b8e3",
      triggerSha: "9f1a2b3",
      triggerMessage: "refactor: migrate database schema validation logic",
      ago: "5h ago",
      segments: ["ok", "ok", "ok", "ok", "ok", "failed", "pending", "pending", "pending"],
      outcome: { kind: "failed", reason: "Context length exceeded during planning step" },
      durationLabel: "1m 12s",
      tokensLabel: "128k (Max)",
      costLabel: "~$0.45",
    },
  ],
};

/* ---------- Job detail ---------- */

export type JobStepStatus = "completed" | "active" | "pending" | "failed";

export interface JobStepInfo {
  step: JobStep;
  label: string;
  status: JobStepStatus;
  durationLabel?: string;
  /** Only meaningful when status === "active". */
  progress?: number; // 0..1
}

export type LlmCallStatus = "done" | "running" | "queued" | "failed";

export interface LlmCall {
  docPath: string;
  model: string;
  tokensIn: string;
  tokensOut: string;
  latencyLabel: string;
  status: LlmCallStatus;
}

export interface JobDetail {
  id: string;
  status: "completed" | "running" | "failed";
  startedAt: string; // human-readable
  durationLabel: string;
  triggerSha: string;
  steps: JobStepInfo[];
  llmCalls: LlmCall[];
  rawEvents: string[]; // JSONL strings
}

/* ---------- Usage ---------- */

export interface UsageMetric {
  label: string;
  value: string;
  deltaPct: number; // signed — positive means up vs previous period
}

export interface UsageBreakdownRow {
  repo: string;
  tokens: string;
  jobs: number;
  avgCost: string;
  lastRun: string;
  lastRunStatus: "ok" | "failed" | "muted";
}

export const USAGE_METRICS: UsageMetric[] = [
  { label: "Tokens used", value: "1,240,500", deltaPct: 12 },
  { label: "Jobs run", value: "42", deltaPct: -4 },
  { label: "Average cost / job", value: "$0.12", deltaPct: -2 },
  { label: "PRs opened", value: "18", deltaPct: 0 },
];

/** 30 daily token-usage values (latest day last). */
export const USAGE_DAILY_TOKENS: number[] = [
  18000, 22000, 14000, 25000, 19000, 31000, 28000, 36000, 30000, 42000, 38000, 47000, 51000, 45000,
  58000, 54000, 61000, 67000, 60000, 72000, 68000, 70000, 64000, 75000, 78000, 72000, 80000, 82000,
  79000, 76000,
];

export const USAGE_BREAKDOWN: UsageBreakdownRow[] = [
  {
    repo: "acme/api-service",
    tokens: "840,200",
    jobs: 24,
    avgCost: "$0.14",
    lastRun: "2 mins ago",
    lastRunStatus: "ok",
  },
  {
    repo: "acme/auth-lib",
    tokens: "210,050",
    jobs: 12,
    avgCost: "$0.08",
    lastRun: "1 hour ago",
    lastRunStatus: "ok",
  },
  {
    repo: "acme/legacy-crm",
    tokens: "150,100",
    jobs: 4,
    avgCost: "$0.18",
    lastRun: "Failed (5h ago)",
    lastRunStatus: "failed",
  },
  {
    repo: "acme/sandbox-env",
    tokens: "40,150",
    jobs: 2,
    avgCost: "$0.09",
    lastRun: "Yesterday",
    lastRunStatus: "muted",
  },
];

/* ---------- Settings ---------- */

export const WORKSPACE_SETTINGS = {
  name: "Gendocs",
  slug: "gendocs-workspace",
  defaultLanguage: "en" as const,
  defaultStrategy: "rolling" as const,
};

export const REPO_JOB_DETAIL: Record<string, Record<string, JobDetail>> = {
  "acme/api-service": {
    "8f2d9a1": {
      id: "8f2d9a1",
      status: "running",
      startedAt: "Apr 26, 2026 14:32:01 UTC",
      durationLabel: "1m 45s",
      triggerSha: "d7a9f2",
      steps: [
        { step: "queued", label: "Queued", status: "completed", durationLabel: "1s" },
        { step: "cloning", label: "Cloning repository", status: "completed", durationLabel: "2s" },
        { step: "indexing", label: "Indexing files", status: "completed", durationLabel: "14s" },
        { step: "mapping", label: "Mapping docs", status: "completed", durationLabel: "3s" },
        { step: "diffing", label: "Diffing commits", status: "completed", durationLabel: "2s" },
        { step: "planning", label: "Planning updates", status: "completed", durationLabel: "8s" },
        { step: "generating", label: "Generating documentation", status: "active", progress: 0.76 },
        { step: "writing", label: "Writing patch", status: "pending" },
        { step: "done", label: "Done", status: "pending" },
      ],
      llmCalls: [
        {
          docPath: "docs/api/auth.md",
          model: "claude-sonnet-4-6",
          tokensIn: "4.2k",
          tokensOut: "1.1k",
          latencyLabel: "8.4s",
          status: "done",
        },
        {
          docPath: "docs/api/users.md",
          model: "claude-sonnet-4-6",
          tokensIn: "3.8k",
          tokensOut: "0.9k",
          latencyLabel: "7.1s",
          status: "done",
        },
        {
          docPath: "docs/api/teams.md",
          model: "claude-sonnet-4-6",
          tokensIn: "5.1k",
          tokensOut: "—",
          latencyLabel: "In progress",
          status: "running",
        },
        {
          docPath: "docs/api/billing.md",
          model: "claude-sonnet-4-6",
          tokensIn: "—",
          tokensOut: "—",
          latencyLabel: "Queued",
          status: "queued",
        },
      ],
      rawEvents: [
        `{"timestamp":"2026-04-26T14:32:01.124Z","level":"info","step":"generating","msg":"starting generation pool","concurrency":4}`,
        `{"timestamp":"2026-04-26T14:32:01.145Z","level":"info","step":"generating","doc":"docs/api/auth.md","action":"prompt_compiled","tokens_est":4150}`,
        `{"timestamp":"2026-04-26T14:32:01.146Z","level":"info","step":"generating","doc":"docs/api/users.md","action":"prompt_compiled","tokens_est":3800}`,
        `{"timestamp":"2026-04-26T14:32:08.245Z","level":"info","step":"generating","doc":"docs/api/users.md","action":"response_received","latency_ms":7100,"tokens_in":3845,"tokens_out":912}`,
        `{"timestamp":"2026-04-26T14:32:09.545Z","level":"info","step":"generating","doc":"docs/api/auth.md","action":"response_received","latency_ms":8400,"tokens_in":4210,"tokens_out":1104}`,
        `{"timestamp":"2026-04-26T14:32:09.550Z","level":"info","step":"generating","doc":"docs/api/teams.md","action":"prompt_compiled","tokens_est":5100}`,
        `{"timestamp":"2026-04-26T14:32:09.551Z","level":"debug","step":"generating","doc":"docs/api/teams.md","action":"streaming_response","chunk_id":1}`,
      ],
    },
  },
};
