import { NextResponse } from "next/server";

import { endCurrentSession } from "@/lib/auth/session";
import { getAppUrl } from "@/lib/auth/urls";

/**
 * POST /api/auth/logout
 *
 * Clears the session cookie and deletes the row. We only accept POST to
 * keep CSRF surface small — sign-out should be triggered by a form submit.
 */
export async function POST() {
  await endCurrentSession();
  return NextResponse.redirect(`${getAppUrl()}/`, { status: 303 });
}
