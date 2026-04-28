import { CodeForm } from "@/components/admin/code-form";
import { CodeRowActions } from "@/components/admin/code-row-actions";
import { listAllCodesForAdmin } from "@/lib/db/repository";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminCodesPage() {
  const codes = await listAllCodesForAdmin(200);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Redemption codes
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Create codes that users can redeem to upgrade their plan. Codes that
          have been fully redeemed stay in the table for audit; deleting one
          stops new redemptions but doesn&apos;t affect users who already used it.
        </p>
      </div>

      <CodeForm />

      <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <header className="border-b border-[var(--color-border)] px-5 py-3">
          <h2 className="text-sm font-medium text-[var(--color-foreground)]">All codes</h2>
        </header>
        {codes.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[var(--color-muted)]">
            No codes yet. Create your first one above.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-background)]/40">
              <tr className="text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Uses</th>
                <th className="px-4 py-3 font-medium">Expires</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {codes.map((c) => {
                const exhausted = c.usesCount >= c.maxUses;
                const expired = c.expiresAt && c.expiresAt.getTime() < Date.now();
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono text-[var(--color-foreground)]">
                      {c.code}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">{c.grantsPlan}</td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">
                      {c.usesCount} / {c.maxUses}
                      {exhausted && (
                        <span className="ml-2 text-[10px] uppercase tracking-wider text-[var(--color-danger)]">
                          exhausted
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">
                      {c.expiresAt ? (
                        <span className={expired ? "text-[var(--color-danger)]" : ""}>
                          {c.expiresAt.toISOString().slice(0, 10)}
                          {expired ? " (expired)" : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-muted)]">
                      {timeAgo(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <CodeRowActions codeId={c.id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
