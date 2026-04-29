/**
 * Thin client for the GitHub App's OAuth endpoints. We reuse the GitHub
 * App (gendocs-dev-santi-ms) as the OAuth provider — no separate OAuth App
 * needed. In the App settings, "Request user authorization (OAuth) during
 * installation" must be enabled, and the callback URL must be set to:
 *
 *   https://<host>/api/auth/callback
 */

interface OAuthEnv {
  clientId: string;
  clientSecret: string;
}

function getOAuthEnv(): OAuthEnv {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET must be set. " +
        "Get them from the GitHub App's settings page (it acts as both App and OAuth provider).",
    );
  }
  return { clientId, clientSecret };
}

export function buildAuthorizeUrl(args: { state: string; redirectUri: string }): string {
  const { clientId } = getOAuthEnv();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", args.redirectUri);
  url.searchParams.set("state", args.state);
  // GitHub Apps don't take a `scope` param; user permissions are declared
  // on the App itself.
  return url.toString();
}

interface AccessTokenResponse {
  access_token: string;
  token_type: string;
  scope?: string;
}

export async function exchangeCodeForToken(args: {
  code: string;
  redirectUri: string;
}): Promise<string> {
  const { clientId, clientSecret } = getOAuthEnv();
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code: args.code,
      redirect_uri: args.redirectUri,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`GitHub token exchange failed: ${res.status} ${res.statusText}`);
  }
  const body = (await res.json()) as Partial<AccessTokenResponse> & { error?: string };
  if (body.error || !body.access_token) {
    throw new Error(`GitHub token exchange returned no token: ${body.error ?? "unknown"}`);
  }
  return body.access_token;
}

export interface GitHubUser {
  id: number;
  login: string;
  avatarUrl: string | null;
}

export async function fetchGitHubUser(accessToken: string): Promise<GitHubUser> {
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`GitHub /user failed: ${res.status} ${res.statusText}`);
  }
  const body = (await res.json()) as {
    id: number;
    login: string;
    avatar_url?: string | null;
  };
  return {
    id: body.id,
    login: body.login,
    avatarUrl: body.avatar_url ?? null,
  };
}

/**
 * Fetch the primary verified email for the authenticated user. Best-effort:
 * if the App lacks the `user:email` permission or the call fails, we
 * return null and notifications stay disabled until the user reconnects.
 */
export async function fetchGitHubPrimaryEmail(
  accessToken: string,
): Promise<string | null> {
  try {
    const res = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      email: string;
      primary?: boolean;
      verified?: boolean;
    }>;
    const primary = rows.find((r) => r.primary && r.verified);
    if (primary?.email) return primary.email;
    const anyVerified = rows.find((r) => r.verified);
    return anyVerified?.email ?? null;
  } catch {
    return null;
  }
}

/**
 * List the installations of *our* GitHub App that the user can manage —
 * spans personal accounts and any org where they have admin access.
 * Used after login to claim installs that belong to the user even when
 * `accountLogin` doesn't match their personal handle (i.e. installs in
 * orgs).
 */
export async function fetchUserInstallationIds(accessToken: string): Promise<number[]> {
  const ids: number[] = [];
  let page = 1;
  // Hard cap to keep us from spinning if a user has hundreds of installs.
  const MAX_PAGES = 5;
  while (page <= MAX_PAGES) {
    const res = await fetch(
      `https://api.github.com/user/installations?per_page=100&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
      },
    );
    if (!res.ok) {
      throw new Error(
        `GitHub /user/installations failed: ${res.status} ${res.statusText}`,
      );
    }
    const body = (await res.json()) as {
      total_count: number;
      installations: Array<{ id: number }>;
    };
    for (const inst of body.installations) ids.push(inst.id);
    if (body.installations.length < 100) break;
    page++;
  }
  return ids;
}
