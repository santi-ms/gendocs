"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ERROR_LABELS: Record<string, string> = {
  invalid_code: "That code doesn't exist.",
  expired: "This code has expired.",
  exhausted: "This code has been fully redeemed.",
  already_redeemed: "You already used this code.",
  rate_limited: "Too many attempts. Try again in a few minutes.",
  "code is required": "Enter a code.",
};

/**
 * Settings → Plan card. Posts to /api/me/redeem-code, refreshes the route
 * on success so the new plan + restored repos appear without reload.
 */
export function RedeemCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await fetch("/api/me/redeem-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        plan?: string;
        reposRestored?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        const msg = json.error ?? `Failed (${res.status})`;
        setError(ERROR_LABELS[msg] ?? msg);
        return;
      }
      setCode("");
      const restored = json.reposRestored ?? 0;
      setSuccess(
        `Upgraded to ${json.plan?.toUpperCase()}.${restored > 0 ? ` Restored ${restored} repo${restored === 1 ? "" : "s"}.` : ""}`,
      );
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="PRO-ABC12345"
          mono
          className="flex-1"
        />
        <Button
          type="submit"
          disabled={isPending || code.trim().length === 0}
          variant="primary"
          size="md"
        >
          {isPending ? "Redeeming…" : "Redeem"}
        </Button>
      </div>
      {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
      {success && <p className="text-xs text-[var(--color-accent)]">{success}</p>}
    </form>
  );
}
