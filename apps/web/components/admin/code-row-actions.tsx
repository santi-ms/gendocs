"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/**
 * One-click "delete" affordance for a redemption code on the admin codes
 * table. Skips a confirm for now (admin surface, low blast radius — the
 * code can always be regenerated). Refresh the route on success so the
 * row disappears without a hard reload.
 */
export function CodeRowActions({ codeId }: { codeId: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const onDelete = () => {
    startTransition(async () => {
      const res = await fetch(`/api/admin/codes/${codeId}`, { method: "DELETE" });
      if (res.ok) router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={isPending}
      className="text-xs text-[var(--color-danger)] transition-opacity hover:underline disabled:opacity-50"
    >
      {isPending ? "Deleting…" : "Delete"}
    </button>
  );
}
