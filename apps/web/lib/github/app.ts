import { App } from "@octokit/app";

let cachedApp: App | null = null;

/**
 * Singleton GitHub App client. Reads `GITHUB_APP_ID` and
 * `GITHUB_APP_PRIVATE_KEY` from env. The private key may be passed
 * either as a multi-line PEM block or with `\n` escape sequences (the
 * latter is what Vercel + GitHub Actions encourage).
 */
export function getGitHubApp(): App {
  if (cachedApp) return cachedApp;

  const appId = process.env.GITHUB_APP_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (!appId || !privateKeyRaw) {
    throw new Error(
      "Missing GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY. See .env.example for setup.",
    );
  }
  const privateKey = privateKeyRaw.replace(/\\n/g, "\n");

  cachedApp = new App({ appId, privateKey });
  return cachedApp;
}

/**
 * Get an Octokit instance authenticated as a specific installation. The
 * returned client carries an installation access token good for ~1 hour.
 */
export async function getInstallationOctokit(installationId: number) {
  const app = getGitHubApp();
  return app.getInstallationOctokit(installationId);
}

/** Concrete type of the per-installation Octokit returned above. */
export type InstallationOctokit = Awaited<ReturnType<typeof getInstallationOctokit>>;

/**
 * Get the raw installation access token string. Useful for shelling out
 * to `git` with `https://x-access-token:<token>@github.com/...` URLs.
 */
export async function getInstallationToken(installationId: number): Promise<string> {
  const octokit = await getInstallationOctokit(installationId);
  const auth = (await octokit.auth({ type: "installation" })) as { token: string };
  return auth.token;
}
