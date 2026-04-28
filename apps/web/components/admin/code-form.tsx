"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const PLANS = [
  { value: "pro", label: "Pro" },
  { value: "max", label: "Max" },
] as const;

type Plan = (typeof PLANS)[number]["value"];

/**
 * Inline form on /admin/codes for minting new redemption codes. The code
 * string itself is optional — leave blank to auto-generate.
 */
export function CodeForm() {
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>("pro");
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState(1);
  const [expiresAt, setExpiresAt] = useState(""); // YYYY-MM-DD
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreated(null);
    const body: Record<string, unknown> = {
      grantsPlan: plan,
      maxUses: Number(maxUses) || 1,
    };
    if (code.trim()) body.code = code.trim();
    if (expiresAt) body.expiresAt = new Date(`${expiresAt}T23:59:59Z`).toISOString();

    startTransition(async () => {
      const res = await fetch("/api/admin/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: { code: string };
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? `Failed (${res.status})`);
        return;
      }
      setCreated(json.code?.code ?? null);
      setCode("");
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <h2 className="text-sm font-medium text-[var(--color-foreground)]">Create code</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code-plan">Plan</Label>
          <div className="flex gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-0.5">
            {PLANS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPlan(p.value)}
                className={cn(
                  "flex-1 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors",
                  plan === p.value
                    ? "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"
                    : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code-max">Max uses</Label>
          <Input
            id="code-max"
            type="number"
            min={1}
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
          />
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="code-str">Code (optional, auto-generated if blank)</Label>
          <Input
            id="code-str"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="PRO-LAUNCH-AB12"
            mono
          />
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="code-expires">Expires (optional)</Label>
          <Input
            id="code-expires"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>
      </div>

      {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
      {created && (
        <p className="font-mono text-xs text-[var(--color-accent)]">
          Created: {created}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending} variant="primary" size="md">
          {isPending ? "Creating…" : "Create code"}
        </Button>
      </div>
    </form>
  );
}
