import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { requireUserOr401 } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

/**
 * PATCH /api/me/notifications
 *
 * Toggle the user's transactional email preference. Body: `{ enabled: boolean }`.
 * No CSRF concerns beyond the same-origin guard — the only writable field
 * is a boolean on the caller's own row.
 */
export async function PATCH(req: Request) {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const auth = await requireUserOr401();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const enabled = (body as { enabled?: unknown } | null)?.enabled;
  if (typeof enabled !== "boolean") {
    return NextResponse.json({ error: "enabled must be a boolean" }, { status: 400 });
  }

  const db = getDb();
  await db
    .update(users)
    .set({ emailNotifications: enabled })
    .where(eq(users.id, auth.user.id));

  return NextResponse.json({ ok: true, enabled });
}
