import { NextResponse } from "next/server";

import { requireAdminUserOr404 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { deleteRedemptionCode } from "@/lib/db/repository";

/**
 * DELETE /api/admin/codes/[id]
 *
 * Hard-deletes a redemption code. Cascades to its `redemptions` rows so
 * users who had already redeemed it keep their plan (the FK has ON DELETE
 * CASCADE on `redemptions`, but `users.plan` is not derived from
 * redemptions — it's a column we already set on success).
 */
export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireAdminUserOr404();
  if (auth.error) return auth.error;

  const { id } = await ctx.params;
  const codeId = Number(id);
  if (!Number.isInteger(codeId) || codeId <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  await deleteRedemptionCode(codeId);
  return NextResponse.json({ ok: true });
}
