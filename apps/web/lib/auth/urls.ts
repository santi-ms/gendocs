/**
 * Absolute URLs are needed by the OAuth flow (GitHub validates redirect_uri
 * against the App's configured callback). Behind Railway's reverse proxy
 * `req.url` can be `http://...` even when the user is on https, so we
 * require an explicit `APP_URL` rather than infer.
 */
export function getAppUrl(): string {
  const raw = process.env.APP_URL;
  if (!raw) {
    throw new Error(
      "APP_URL must be set (e.g. https://gendocsweb-production.up.railway.app or http://localhost:3000).",
    );
  }
  return raw.replace(/\/+$/, "");
}

export function getCallbackUrl(): string {
  return `${getAppUrl()}/api/auth/callback`;
}
