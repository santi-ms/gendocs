import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import {
  redemptionCodes,
  redemptions,
  repos,
  users,
  type PlanTier,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const db = getDb();

  const [usersByPlan, totalUsers, totalRepos, totalCodes, totalRedemptions] =
    await Promise.all([
      db
        .select({ plan: users.plan, count: sql<number>`count(*)::int` })
        .from(users)
        .groupBy(users.plan),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(repos),
      db.select({ count: sql<number>`count(*)::int` }).from(redemptionCodes),
      db.select({ count: sql<number>`count(*)::int` }).from(redemptions),
    ]);

  const planCounts: Record<PlanTier, number> = { free: 0, pro: 0, max: 0 };
  for (const row of usersByPlan) planCounts[row.plan] = row.count;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Admin
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Operational overview. Numbers are live (no caching).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Users" value={totalUsers[0]?.count ?? 0} />
        <Stat label="Repos" value={totalRepos[0]?.count ?? 0} />
        <Stat label="Codes" value={totalCodes[0]?.count ?? 0} />
        <Stat label="Redemptions" value={totalRedemptions[0]?.count ?? 0} />
      </div>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <header className="border-b border-[var(--color-border)] px-5 py-3">
          <h2 className="text-sm font-medium text-[var(--color-foreground)]">
            Plan distribution
          </h2>
        </header>
        <div className="grid grid-cols-3 divide-x divide-[var(--color-border)]">
          <PlanCell label="Free" count={planCounts.free} />
          <PlanCell label="Pro" count={planCounts.pro} />
          <PlanCell label="Max" count={planCounts.max} />
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-1 font-mono text-2xl text-[var(--color-foreground)]">{value}</div>
    </div>
  );
}

function PlanCell({ label, count }: { label: string; count: number }) {
  return (
    <div className="px-5 py-4 text-center">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-1 font-mono text-2xl text-[var(--color-foreground)]">{count}</div>
    </div>
  );
}
