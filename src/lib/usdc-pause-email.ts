import { appUrl } from "./config";
import { deliverOnce, noteFromRenan, type CreatorEmailResult } from "./creator-emails";
import { query, str } from "./db";
import { emailConfigured, liveEmailEnabled } from "./email";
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
  return noteFromRenan("USDC payments are paused", name, [
    "I've paused USDC on every page, because the legal side isn't clear. I don't have a date for when it's back.",
    ...(others.length
      ? [`People can still pay you with ${others.join(" and ")}, so you don't need to do anything. The USDC you already got is in your wallet and isn't affected.`]
      : [
        "USDC was the only way to pay you, so your page can't take payments right now. If PayPal or Stripe works in your country, you can connect one here:",
        { label: "Add a payment method", url: `${appUrl()}/dashboard/stripe` },
        "The USDC you already got is in your wallet and isn't affected.",
      ]),
    "If you have a question, just reply.",
  ], "You got this email because you connected a USDC wallet to your buymeatokens page.");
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
