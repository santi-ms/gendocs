import { NextResponse } from "next/server";

import {
  exchangeCodeForToken,
  fetchGitHubPrimaryEmail,
  fetchGitHubUser,
  fetchUserInstallationIds,
} from "@/lib/auth/github-oauth";
import {
  readAndClearOAuthNonceCookie,
  startSessionForUser,
} from "@/lib/auth/session";
import { verifyState } from "@/lib/auth/state";
import { getAppUrl, getCallbackUrl } from "@/lib/auth/urls";
import {
  claimInstallsByGithubIds,
  claimOrphanInstallsForUser,
  upsertUserByGithub,
} from "@/lib/db/repository";

/**
 * GET /api/auth/callback?code=...&state=...[&installation_id=...]
 *
 * GitHub redirects here after the user approves the OAuth/install flow.
 * Three branches:
 *  - Bare login (just `code`): mint session, send to `state.next` (default /repos).
 *  - Install-while-logged-in (`code` + `installation_id`): mint session,
 *    forward to /onboarding so the install can be claimed and configured.
 *  - Post-install bounce-back (no `code`, just `installation_id`): user
 *    came from a setup_url-style flow; force them through login first.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const installationId = url.searchParams.get("installation_id");

  if (!code) {
    if (installationId) {
      const next = `/onboarding?installation_id=${encodeURIComponent(installationId)}`;
      return NextResponse.redirect(
        `${getAppUrl()}/api/auth/login?next=${encodeURIComponent(next)}`,
      );
    }
    return errorRedirect("missing_code");
  }
  if (!stateParam) return errorRedirect("missing_state");

  const expectedNonce = await readAndClearOAuthNonceCookie();
  if (!expectedNonce) return errorRedirect("missing_nonce");

  const payload = verifyState(stateParam, expectedNonce);
  if (!payload) return errorRedirect("bad_state");

  let token: string;
  try {
    token = await exchangeCodeForToken({ code, redirectUri: getCallbackUrl() });
  } catch (err) {
    console.error("[auth/callback] token exchange failed", err);
    return errorRedirect("token_exchange_failed");
  }

  let ghUser;
  try {
    ghUser = await fetchGitHubUser(token);
  } catch (err) {
    console.error("[auth/callback] /user fetch failed", err);
    return errorRedirect("user_fetch_failed");
  }

  // Best-effort email fetch — a missing email leaves the user without
  // notifications but doesn't block the login flow.
  const email = await fetchGitHubPrimaryEmail(token);

  const user = await upsertUserByGithub({
    githubUserId: ghUser.id,
    login: ghUser.login,
    avatarUrl: ghUser.avatarUrl,
    email,
  });
  // Sweep up pre-auth installs the user owns. Two passes:
  //  - claimOrphanInstallsForUser handles the easy case where the install's
  //    accountLogin already matches the user's GitHub login.
  //  - claimInstallsByGithubIds covers org installs by asking GitHub for the
  //    authoritative list of installs the user can manage.
  // Both are best-effort: a network failure on the orgs lookup shouldn't
  // block the login itself.
  await claimOrphanInstallsForUser({ userId: user.id, login: user.login });
  try {
    const installIds = await fetchUserInstallationIds(token);
    await claimInstallsByGithubIds({
      userId: user.id,
      githubInstallationIds: installIds,
    });
  } catch (err) {
    console.error("[auth/callback] /user/installations claim failed", err);
  }
  await startSessionForUser(user.id);

  // If the user just installed the App in the same flow, route through
  // onboarding so the install can be claimed + the language picked.
  const dest = installationId
    ? `/onboarding?installation_id=${encodeURIComponent(installationId)}`
    : payload.next;

  return NextResponse.redirect(`${getAppUrl()}${dest}`);
}

function errorRedirect(reason: string): NextResponse {
  return NextResponse.redirect(
    `${getAppUrl()}/sign-in?error=${encodeURIComponent(reason)}`,
  );
}
