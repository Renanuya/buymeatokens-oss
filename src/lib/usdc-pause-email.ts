import { appUrl } from "./config";
import { deliverOnce, PAYPAL, STRIPE, type CreatorEmailResult } from "./creator-emails";
import { query, str } from "./db";
import { emailConfigured, liveEmailEnabled } from "./email";
import { methodList, renderEmail, type Method } from "./email-layout";
import { oneLine, shortName } from "./format";
import { USDC_PAUSED } from "./usdc-status";

// One notice to every creator who has a USDC wallet connected while USDC is paused (src/lib/usdc-status.ts).
// It shares the setup emails' delivery claims, so each creator gets it at most once.

export const USDC_PAUSED_TEMPLATE = "usdc-paused-v1";
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;

export function usdcPausedEmail(creator: { name: string; username: string | null; otherMethods: string[] }) {
  const name = shortName(oneLine(creator.name)) || creator.username || "there";
  const others = creator.otherMethods;
  const content = {
    subject: "USDC payments are paused on your page",
    preheader: others.length ? "Your other payment methods keep working." : "Your page can't take payments until you add another method.",
    eyebrow: "A change to your payments",
    heading: "USDC payments are paused",
    paragraphs: [
      "We've turned USDC off on every buymeatokens page because of legal uncertainty. We don't have a confirmed date for turning it back on.",
      others.length
        ? `Supporters can still pay you with ${others.join(" and ")}, so there's nothing you need to do.`
        : "USDC was the only way to pay you, so your page can't receive support right now. If PayPal or Stripe is available in your country, you can connect one now.",
      "USDC you already received went straight to your wallet and isn't affected, and your past support stays on your page. We've kept your wallet address. You can remove it at any time.",
    ],
    footer: "You're receiving this because you connected a USDC wallet to your buymeatokens page.",
  };
  const button = { label: "Open payment settings", url: `${appUrl()}/dashboard/stripe` };
  const status = (method: Method): Method =>
    ({ ...method, status: others.includes(method.name) ? { state: "on", label: "On" } : { state: "off", label: "Not connected" } });
  const visual = methodList([
    { name: "USDC on Base", detail: "Your page shows a note about it", status: { state: "warning", label: "Paused" } },
    status(PAYPAL),
    status(STRIPE),
  ]);
  const text = [`Hi ${name},`, "", content.heading, "", ...content.paragraphs.flatMap((p) => [p, ""]),
    `${button.label}: ${button.url}`, "", "Stuck on anything? Just reply to this email.", "",
    "Renan", "Founder, buymeatokens", "", content.footer].join("\n");
  const html = renderEmail({ ...content, title: content.subject, greeting: `Hi ${name},`, visual, button });
  return { subject: content.subject, preheader: content.preheader, text, html };
}

/** Called every minute by the email worker. Mails up to `limit` creators who haven't been told yet, none after `deadline`. */
export async function processUsdcPauseEmails(limit = 5, deadline = Infinity): Promise<Partial<Record<CreatorEmailResult, number>>> {
  if (!USDC_PAUSED || !liveEmailEnabled() || !emailConfigured()) return {};
  const pending = await query(
    `SELECT u.id, u.display_name, u.username, u.email, NULLIF(u.paypal_email, '') IS NOT NULL AS has_paypal,
       (NULLIF(u.stripe_key_enc, '') IS NOT NULL AND u.stripe_mode IS DISTINCT FROM 'test') AS has_cards
     FROM users u LEFT JOIN creator_email_deliveries d ON d.user_id = u.id AND d.template = ?
     WHERE u.auth_id LIKE 'github:%' AND NULLIF(u.email, '') IS NOT NULL AND NULLIF(u.usdc_address, '') IS NOT NULL
       AND (d.user_id IS NULL OR (d.status = 'failed' AND d.attempt_count < ? AND d.attempted_at <= ?))
     ORDER BY u.created_at ASC, u.id ASC LIMIT ?`,
    [USDC_PAUSED_TEMPLATE, MAX_ATTEMPTS, Date.now() - RETRY_DELAY, limit],
  );
  const results: Partial<Record<CreatorEmailResult, number>> = {};
  for (const [index, r] of pending.rows.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    if (Date.now() >= deadline) break;
    const message = usdcPausedEmail({
      name: String(r.display_name),
      username: str(r.username),
      otherMethods: [r.has_paypal && "PayPal", r.has_cards && "Stripe"].filter((m): m is string => Boolean(m)),
    });
    const result = await deliverOnce({ userId: String(r.id), template: USDC_PAUSED_TEMPLATE, to: String(r.email), ...message });
    results[result] = (results[result] ?? 0) + 1;
  }
  return results;
}
