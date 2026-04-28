import { AppShell } from "@/components/app-shell/app-shell";
import { requireUser } from "@/lib/auth";
import { ensureCurrentUsagePeriod } from "@/lib/db/repository";
import { capacityPct, PLAN_LIMITS } from "@/lib/plans";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const period = await ensureCurrentUsagePeriod(user.id);
  const pct = capacityPct({
    costUsdAccumulated: period.costUsdAccumulated,
    capacityUsd: PLAN_LIMITS[user.plan].capacityUsd,
  });
  return (
    <AppShell
      user={{
        login: user.login,
        avatarUrl: user.avatarUrl,
        plan: user.plan,
        isAdmin: user.isAdmin,
        capacityPct: pct,
      }}
    >
      {children}
    </AppShell>
  );
}
