import { NextResponse } from "next/server";

import { buildAuthorizeUrl } from "@/lib/auth/github-oauth";
import { setOAuthNonceCookie } from "@/lib/auth/session";
import { createState } from "@/lib/auth/state";
import { getCallbackUrl } from "@/lib/auth/urls";

/**
 * GET /api/auth/login?next=/path
 *
 * Kicks off the GitHub OAuth flow. Stores a CSRF nonce in a short-lived
 * httpOnly cookie and signs the same nonce + sanitized `next` path into
 * the `state` query param so the callback can verify both pieces match.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawNext = url.searchParams.get("next");
  const next = sanitizeNext(rawNext);

  const { state, nonce } = createState(next);
  await setOAuthNonceCookie(nonce);

  const authorizeUrl = buildAuthorizeUrl({
    state,
    redirectUri: getCallbackUrl(),
  });

  return NextResponse.redirect(authorizeUrl);
}

/**
 * Only allow same-origin paths to ride along in `next`. Anything that isn't
 * a single leading-slash path falls back to /repos (post-login default).
 */
function sanitizeNext(raw: string | null): string {
  if (!raw) return "/repos";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/repos";
  return raw;
}
