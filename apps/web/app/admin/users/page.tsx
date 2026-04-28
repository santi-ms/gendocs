import { listAllUsersForAdmin } from "@/lib/db/repository";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const rows = await listAllUsersForAdmin(200);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Users
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          All authenticated users. Sorted by signup date (newest first).
        </p>
      </div>

      <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
            <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
              <th className="px-4 py-3 font-medium">Login</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Signed up</th>
              <th className="px-4 py-3 font-medium">Last seen</th>
              <th className="px-4 py-3 font-medium">Admin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <a
                    href={`https://github.com/${u.login}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)]"
                  >
                    {u.login}
                  </a>
                </td>
                <td className="px-4 py-3 text-[var(--color-muted)]">{u.plan}</td>
                <td className="px-4 py-3 text-[var(--color-muted)]">{timeAgo(u.createdAt)}</td>
                <td className="px-4 py-3 text-[var(--color-muted)]">
                  {timeAgo(u.lastSeenAt)}
                </td>
                <td className="px-4 py-3 text-[var(--color-muted)]">
                  {u.isAdmin ? "✓" : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
