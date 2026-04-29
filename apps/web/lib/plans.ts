import type { DocProfile, PlanTier } from "@/lib/db/schema";

/**
 * Plan limits in one place. The runner enforces these before enqueueing
 * jobs and at the webhook/onboarding edges.
 *
 * `capacityUsd` is the LLM-cost budget for the month, expressed in
 * dollars-of-Anthropic-spend. Set so each plan keeps ~50% margin against
 * its subscription price (Free is fully absorbed).
 *
 * `allowedProfiles` gates the doc-profile picker — Free users can only
 * choose Minimal/Basic so a runaway init can't blow past their budget on
 * the first day of the month.
 */
export interface PlanLimits {
  /** Display name. */
  label: string;
  /** USD/month sticker price (0 for free). */
  priceUsd: number;
  /** Max simultaneously connected repos. */
  repos: number;
  /** Monthly LLM-cost budget in USD. */
  capacityUsd: number;
  /** Doc profiles selectable on this plan. */
  allowedProfiles: readonly DocProfile[];
  /** Default profile new repos start with on this plan. */
  defaultProfile: DocProfile;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    label: "Free",
    priceUsd: 0,
    repos: 1,
    capacityUsd: 0.5,
    allowedProfiles: ["minimal", "basic"],
    defaultProfile: "minimal",
  },
  pro: {
    label: "Pro",
    priceUsd: 10,
    repos: 3,
    capacityUsd: 5,
    // Detailed is intentionally not enabled yet — the runner currently
    // generates the same docs as Standard for it. Re-enable once the
    // architecture/ADR pipeline ships (see packages/runner/src/lib/profile.ts).
    allowedProfiles: ["minimal", "basic", "standard"],
    defaultProfile: "standard",
  },
  max: {
    label: "Max",
    priceUsd: 20,
    repos: 5,
    capacityUsd: 10,
    allowedProfiles: ["minimal", "basic", "standard"],
    defaultProfile: "standard",
  },
};

export const DOC_PROFILE_LABELS: Record<DocProfile, { label: string; hint: string }> = {
  minimal: {
    label: "Minimal",
    hint: "Just a polished overview. Cheapest option, ideal for small libs.",
  },
  basic: {
    label: "Basic",
    hint: "Overview + a short project tour.",
  },
  standard: {
    label: "Standard",
    hint: "Overview + one page per main module. Recommended.",
  },
  detailed: {
    label: "Detailed",
    hint: "Coming soon — adds architecture and design-decision pages.",
  },
};

/**
 * Capacity gate: deferred so a single in-flight job is allowed even when it
 * pushes the total above 100% (Claude.ai-style soft cap). The next job will
 * be refused until the period rolls over.
 */
export function isOverCapacity(args: {
  costUsdAccumulated: number;
  capacityUsd: number;
}): boolean {
  return args.costUsdAccumulated >= args.capacityUsd;
}

export function capacityPct(args: {
  costUsdAccumulated: number;
  capacityUsd: number;
}): number {
  if (args.capacityUsd <= 0) return 100;
  const pct = (args.costUsdAccumulated / args.capacityUsd) * 100;
  return Math.max(0, Math.min(100, pct));
}

/**
 * UTC month boundaries used as the period key for `usage_periods`. Picking
 * UTC keeps the rollover identical for every user no matter their tz.
 */
export function currentPeriodBounds(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start, end };
}
