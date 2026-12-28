// "You got support" emails to creators, sent by the minute email worker (/api/cron/emails).
//
// - Every confirmed payment (Stripe, PayPal or USDC) is announced once, in the creator's next email.
// - A creator gets at most one such email in BATCH_MS: payments that arrive in the meantime are collected into the
//   next one, so a busy day is a handful of emails, not one per payment.
// - support_notifications holds one row per payment, claimed atomically before sending, so overlapping workers
//   can't announce a payment twice. Rejected sends are retried like the other emails; ambiguous ones never are.
// - Creators can turn these off under Account (users.support_emails). Payments that arrive while they're off are
//   marked skipped, so turning them back on doesn't announce old support.
// - Only payments confirmed after this feature shipped (the schema_migrations ledger row) and within MAX_AGE_MS are
//   announced, so switching email on after a pause never mails a pile of old news.

import { createHash } from "node:crypto";
import { appUrl } from "./config";
import { num, query, str } from "./db";
import { deliverEmail, emailConfigured, liveEmailEnabled } from "./email";
import { amountReceived, detailRows, mailButton, mailText, renderMail } from "./email-layout";
import { formatDate, formatTokens, formatUsd, oneLine } from "./format";
import { recordOpsEvent } from "./ops";

export const SUPPORT_LEDGER = "support-notifications-v1";
/** At most one support email per creator in this window. */
export const BATCH_MS = 10 * 60 * 1000;
export const MAX_AGE_MS = 7 * 86_400_000;
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;
/** Payments in one email; more wait for the next one. */
const PER_EMAIL = 20;
/** Supporters listed by name in one email; the rest are counted. */
const LISTED = 5;
const CREATORS_PER_TICK = 10;

export type SupportItem = {
  id: string;
  supporterName: string;
  message: string;
  amountCents: number;
  units: number;
  method: string;
  test: boolean;
  paidAt: number;
};

export type SupportEmailResult = "sent" | "skipped" | "failed" | "unknown" | "none";

const METHOD_LABEL: Record<string, string> = { stripe: "card", paypal: "PayPal", usdc: "USDC on Base" };

/** A supporter name that is safe in a subject line: one line, no control characters, not too long. */
export const cleanName = (name: string, max = 40) => oneLine(name, max);

/** A notification from buymeatokens, not a note from Renan: the amount, who sent it, their message and the details. */
export function supportEmail(items: SupportItem[], base = appUrl()) {
  // Live and test-mode payments are never added together: a mixed batch is counted from its live payments only.
  const sim = items.filter((i) => i.test);
  const live = items.filter((i) => !i.test);
  const test = live.length === 0;
  const counted = test ? sim : live;
  const sum = (list: SupportItem[]) => formatUsd(list.reduce((cents, i) => cents + i.amountCents, 0));
  const nameOf = (item: SupportItem, max?: number) => cleanName(item.supporterName, max) || "Someone";
  const method = (item: SupportItem) => METHOD_LABEL[item.method] ?? item.method;
  const amount = sum(counted);
  const from = counted.length === 1 ? nameOf(counted[0]) : `${counted.length} supporters`;
  const subject = `${test ? "[Test] " : ""}You received ${amount} from ${from}`;
  const notes = [
    ...(test ? [counted.length === 1 ? "This was a test-mode payment, so no real money moved." : "These were test-mode payments, so no real money moved."] : []),
    ...(!test && sim.length ? [`This batch also had ${sim.length} test-mode payment${sim.length === 1 ? "" : "s"} worth ${sum(sim)}. Test payments are not counted above and no real money moved.`] : []),
  ];
  const only = items.length === 1 ? items[0] : null;
  const listed = [...live, ...sim].slice(0, LISTED);
  const more = items.length - listed.length;
  const meta = (item: SupportItem) => `${formatTokens(item.units)} tokens, ${method(item)}${item.test ? ", test" : ""}`;
  const rows = only ? [
    { label: "Tokens", value: formatTokens(only.units) },
    { label: "Paid with", value: method(only) },
    { label: "Date", value: formatDate(only.paidAt) },
  ] : listed.map((item) => ({
    label: nameOf(item, 60),
    note: item.message.trim() ? `${meta(item)}: “${item.message.trim()}”` : meta(item),
    value: formatUsd(item.amountCents),
    strong: true,
  }));
  const url = `${base}/dashboard#recent-support`;
  const reason = "You get this email when someone supports your page.";
  const turnOffUrl = `${base}/dashboard/account#emails`;
  const message = only?.message.trim();
  const html = renderMail({
    title: subject,
    preheader: message ? `“${cleanName(message, 90)}”` : `${formatTokens(counted.reduce((units, i) => units + i.units, 0))} tokens for your page.`,
    body: [
      amountReceived({ amount, from, message }),
      detailRows(rows),
      ...(more > 0 ? [mailText(`And ${more} more on your dashboard.`)] : []),
      ...notes.map(mailText),
      mailButton("View in dashboard", url, true),
    ].join("\n"),
    reason,
    turnOffUrl,
  });
  const text = [`You received ${amount} from ${from}.`, "",
    ...listed.flatMap((i) => [
      `${formatUsd(i.amountCents)}  ${nameOf(i, 60)} (${meta(i)})`,
      ...(i.message.trim() ? [`  "${i.message.trim()}"`] : []),
    ]),
    ...(more > 0 ? [`and ${more} more on your dashboard`] : []), "",
    ...notes.flatMap((note) => [note, ""]),
    `View in dashboard: ${url}`, "", `${reason} Turn these emails off: ${turnOffUrl}`].join("\n");
  return { subject, html, text };
}

/** Creators with payments waiting to be announced whose last support email is older than BATCH_MS. */
async function dueCreators(now: number, limit: number): Promise<string[]> {
  const rs = await query(
    `SELECT d.creator_id FROM donations d
     JOIN schema_migrations m ON m.id = ?
     LEFT JOIN support_notifications n ON n.donation_id = d.id
     WHERE d.status = 'paid' AND d.paid_at >= m.applied_at AND d.paid_at >= ?
       AND (n.donation_id IS NULL OR (n.status = 'failed' AND n.attempt_count < ? AND n.attempted_at <= ?))
       AND NOT EXISTS (SELECT 1 FROM support_notifications s WHERE s.creator_id = d.creator_id
         AND s.status IN ('sending', 'sent', 'unknown') AND s.attempted_at > ?)
     GROUP BY d.creator_id ORDER BY MIN(d.paid_at) ASC LIMIT ?`,
    [SUPPORT_LEDGER, now - MAX_AGE_MS, MAX_ATTEMPTS, now - RETRY_DELAY, now - BATCH_MS, limit],
  );
  return rs.rows.map((r) => String(r.creator_id));
}

/** Claims, then announces, the creator's waiting payments in one email. */
export async function sendSupportEmail(creatorId: string, now = Date.now()): Promise<SupportEmailResult> {
  const claim = await query(
    `WITH due AS (
       SELECT d.id FROM donations d
       JOIN schema_migrations m ON m.id = ?
       LEFT JOIN support_notifications n ON n.donation_id = d.id
       WHERE d.creator_id = ? AND d.status = 'paid' AND d.paid_at >= m.applied_at AND d.paid_at >= ?
         AND (n.donation_id IS NULL OR (n.status = 'failed' AND n.attempt_count < ? AND n.attempted_at <= ?))
       ORDER BY d.paid_at ASC LIMIT ?
     )
     INSERT INTO support_notifications (donation_id, creator_id, status, attempted_at)
     SELECT id, ?::text, 'sending', ?::bigint FROM due
     ON CONFLICT (donation_id) DO UPDATE SET status = 'sending', attempted_at = excluded.attempted_at,
       attempt_count = support_notifications.attempt_count + 1
     WHERE support_notifications.status = 'failed' AND support_notifications.attempt_count < ?
       AND support_notifications.attempted_at <= ?
     RETURNING donation_id`,
    [SUPPORT_LEDGER, creatorId, now - MAX_AGE_MS, MAX_ATTEMPTS, now - RETRY_DELAY, PER_EMAIL,
      creatorId, now, MAX_ATTEMPTS, now - RETRY_DELAY],
  );
  const ids = claim.rows.map((r) => String(r.donation_id));
  if (!ids.length) return "none";
  const marks = ids.map(() => "?").join(", ");
  const finish = (status: string, providerId: string | null = null) => query(
    `UPDATE support_notifications SET status = ?, sent_at = ?, provider_id = ? WHERE donation_id IN (${marks})`,
    [status, status === "sent" ? Date.now() : null, providerId, ...ids],
  );

  const [creatorRs, itemsRs] = await Promise.all([
    query("SELECT username, email, support_emails FROM users WHERE id = ?", [creatorId]),
    query(
      `SELECT id, supporter_name, message, amount_cents, units, method, stripe_mode, paid_at FROM donations
       WHERE id IN (${marks}) AND status = 'paid' ORDER BY paid_at ASC`,
      ids,
    ),
  ]);
  const creator = creatorRs.rows[0];
  const email = str(creator?.email)?.trim();
  const username = str(creator?.username);
  if (!creator || !email || !username || creator.support_emails === false || !itemsRs.rows.length) {
    await finish("skipped");
    return "skipped";
  }
  const items: SupportItem[] = itemsRs.rows.map((r) => ({
    id: String(r.id),
    supporterName: str(r.supporter_name) ?? "",
    message: str(r.message) ?? "",
    amountCents: num(r.amount_cents) ?? 0,
    units: num(r.units) ?? 0,
    method: str(r.method) ?? "stripe",
    test: str(r.stripe_mode) === "test",
    paidAt: num(r.paid_at) ?? 0,
  }));
  const { subject, html, text } = supportEmail(items);
  const key = `support-${createHash("sha256").update([...ids].sort().join(",")).digest("hex").slice(0, 40)}`;
  const outcome = await deliverEmail({ to: email, subject, html, text, idempotencyKey: key });
  const status = outcome.status === "accepted" ? "sent" : outcome.status === "unknown" ? "unknown" : "failed";
  await finish(status, outcome.status === "accepted" ? outcome.id : null);
  if (status !== "sent") await recordOpsEvent("[email] support email not sent", [`status ${outcome.status}`, creatorId]);
  return status;
}

/** One tick of the worker: up to CREATORS_PER_TICK creators, a short pause between sends, and none started after `deadline`. */
export async function processSupportEmails(now = Date.now(), deadline = Infinity) {
  if (!liveEmailEnabled()) return { testMode: true, sent: 0 };
  if (!emailConfigured()) return { configured: false, sent: 0 };
  const results: Record<string, number> = { sent: 0 };
  const creators = await dueCreators(now, CREATORS_PER_TICK);
  for (let index = 0; index < creators.length && Date.now() < deadline; index++) {
    const result = await sendSupportEmail(creators[index], now);
    results[result] = (results[result] ?? 0) + 1;
    if (index + 1 < creators.length) await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return results;
}
