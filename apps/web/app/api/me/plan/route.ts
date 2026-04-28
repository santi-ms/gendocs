import { NextResponse } from "next/server";

import { requireUserOr401 } from "@/lib/auth";
import {
  countActiveReposForUser,
  ensureCurrentUsagePeriod,
} from "@/lib/db/repository";
import { capacityPct, currentPeriodBounds, PLAN_LIMITS } from "@/lib/plans";

/**
 * GET /api/me/plan
 *
 * Returns everything the Settings → Plan tab and the sidebar badge need to
 * render: the user's plan tier, sticker price, repo cap and current usage,
 * and the monthly capacity percentage with its reset timestamp.
 */
export async function GET() {
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  const limits = PLAN_LIMITS[auth.user.plan];
  const [period, repoCount] = await Promise.all([
    ensureCurrentUsagePeriod(auth.user.id),
    countActiveReposForUser(auth.user.id),
  ]);
  const { end } = currentPeriodBounds();

  return NextResponse.json({
    plan: auth.user.plan,
    label: limits.label,
    priceUsd: limits.priceUsd,
    repos: { used: repoCount, limit: limits.repos },
    capacity: {
      pct: capacityPct({
        costUsdAccumulated: period.costUsdAccumulated,
        capacityUsd: limits.capacityUsd,
      }),
      costUsdAccumulated: period.costUsdAccumulated,
      capacityUsd: limits.capacityUsd,
      jobsCount: period.jobsCount,
      resetsAt: end.toISOString(),
    },
    planUpdatedAt: auth.user.planUpdatedAt?.toISOString() ?? null,
  });
}
