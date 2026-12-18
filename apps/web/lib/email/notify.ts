/**
 * Transactional email via Resend. Graceful no-op when RESEND_API_KEY (or
 * EMAIL_FROM) is missing — the worker logs that it skipped and the job
 * still succeeds. This way the feature ships dark and turns on the moment
 * the env vars land in Railway.
 *
 * Set up:
 *   1. Create a Resend account (https://resend.com), add a verified domain.
 *   2. Set RESEND_API_KEY and EMAIL_FROM (e.g. "Gendocs <docs@yourdomain>")
 *      on Railway.
 *   3. Optionally set EMAIL_REPLY_TO.
 */

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  /** Plain-text fallback. Defaults to the html stripped of tags. */
  text?: string;
}

interface ResendError {
  message: string;
  name?: string;
}

/**
 * Returns true on send, false on no-op (config missing) or transient
 * failure. Callers should never block on this — it's fire-and-forget.
 */
export async function sendEmail(args: SendArgs): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.info("[email] skipped: RESEND_API_KEY/EMAIL_FROM not configured");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: args.to,
        subject: args.subject,
        html: args.html,
        text: args.text ?? stripHtml(args.html),
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ResendError;
      console.error("[email] resend failed", { status: res.status, body });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] resend threw", err);
    return false;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/* ---------- Templates ---------- */

interface PrOpenedArgs {
  to: string;
  repoFullName: string;
  prNumber: number;
  prUrl: string;
  changeCount: number;
  appUrl: string;
}

export async function sendPrOpenedEmail(args: PrOpenedArgs): Promise<boolean> {
  const subject = `[gendocs] PR #${args.prNumber} ready for ${args.repoFullName}`;
  const html = `
    <div style="font-family: -apple-system, system-ui, sans-serif; max-width: 560px; margin: 0 auto; color: #111;">
      <h2 style="margin: 0 0 16px;">Your docs PR is ready</h2>
      <p style="margin: 0 0 12px; color: #444;">
        Gendocs opened a pull request on
        <code style="background: #f4f4f5; padding: 2px 6px; border-radius: 4px;">${escapeHtml(args.repoFullName)}</code>
        with <strong>${args.changeCount}</strong> documentation change${args.changeCount === 1 ? "" : "s"}.
      </p>
      <p style="margin: 0 0 24px;">
        <a
          href="${args.prUrl}"
          style="display: inline-block; background: #18181b; color: #fff; padding: 10px 16px; border-radius: 6px; text-decoration: none; font-weight: 500;"
        >Review PR #${args.prNumber}</a>
      </p>
      <p style="margin: 0; font-size: 13px; color: #71717a;">
        You're getting this because gendocs runs on this repo. Manage notifications
        from <a href="${args.appUrl}/settings" style="color: #71717a;">settings</a>.
      </p>
    </div>`;
  return sendEmail({ to: args.to, subject, html });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
