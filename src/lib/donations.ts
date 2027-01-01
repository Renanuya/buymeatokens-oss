import { num, query, str, type Row } from "./db";
import { newId } from "./crypto";
import { pageMode } from "./page-mode";
import { SUPPORT_RETURNING, enqueueWebhooksCte } from "./webhook-events";
import type { StripeMode, User } from "./users";

export type DonationStatus = "pending" | "paid" | "expired" | "failed";

export type Donation = {
  id: string;
  creatorId: string;
  stripeSessionId: string | null;
  stripeMode: StripeMode;
  units: number;
  /** What still counts, after any partial refund. */
  amountCents: number;
  /** What a partial refund took off amountCents. */
  refundedCents: number;
  stripePaymentIntent: string | null;
  /** When Stripe was last asked about refunds of it. */
  refundCheckedAt: number | null;
  currency: string;
  supporterName: string;
  message: string;
  status: DonationStatus;
  createdAt: number;
  paidAt: number | null;
  /** The creator's reply to the message, if any. */
  reply: string | null;
  repliedAt: number | null;
  /** When the creator liked (hearted) the message; null if they haven't. */
  likedAt: number | null;
};

export type Stats = { units: number; cents: number; supporters: number };

export const REPLY_MAX_LENGTH = 500;

function mapDonation(r: Row): Donation {
  return {
    id: String(r.id),
    creatorId: String(r.creator_id),
    stripeSessionId: str(r.stripe_session_id),
    stripeMode: str(r.stripe_mode) === "test" ? "test" : "live",
    units: num(r.units) ?? 0,
    amountCents: num(r.amount_cents) ?? 0,
    refundedCents: num(r.refunded_cents) ?? 0,
    stripePaymentIntent: str(r.stripe_payment_intent),
    refundCheckedAt: num(r.stripe_refund_checked_at),
    currency: str(r.currency) ?? "usd",
    supporterName: str(r.supporter_name) ?? "",
    message: str(r.message) ?? "",
    status: (str(r.status) ?? "pending") as DonationStatus,
    createdAt: num(r.created_at) ?? 0,
    paidAt: num(r.paid_at),
    reply: str(r.reply) || null,
    repliedAt: num(r.replied_at),
    likedAt: num(r.liked_at),
  };
}

/**
 * Sets (or with an empty text, removes) the creator's reply to one of their paid supports.
 * Returns false when the support isn't theirs or isn't paid.
 */
export async function setReply(creatorId: string, donationId: string, text: string): Promise<boolean> {
  const reply = text.trim().slice(0, REPLY_MAX_LENGTH);
  const rs = await query(
    "UPDATE donations SET reply = ?, replied_at = ? WHERE id = ? AND creator_id = ? AND status = 'paid'",
    [reply || null, reply ? Date.now() : null, donationId, creatorId],
  );
  return rs.rowsAffected > 0;
}

/** Likes or unlikes one of the creator's paid supports. Returns false when it isn't theirs or isn't paid. */
export async function setLiked(creatorId: string, donationId: string, liked: boolean): Promise<boolean> {
  const rs = await query(
    "UPDATE donations SET liked_at = ? WHERE id = ? AND creator_id = ? AND status = 'paid'",
    [liked ? Date.now() : null, donationId, creatorId],
  );
  return rs.rowsAffected > 0;
}

export async function createPendingDonation(input: {
  creatorId: string;
  stripeMode: StripeMode;
  units: number;
  amountCents: number;
  supporterName: string;
  message: string;
  method?: "stripe" | "paypal";
  /** The PayPal address the supporter is sent to pay. The payment only counts when it went there. */
  paypalReceiver?: string;
  /** Where the supporter's visit came from, for Analytics (src/lib/visit-source.ts). */
  visitSource?: string | null;
}): Promise<string> {
  const id = newId();
  await query(
    `INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, currency, supporter_name, message, status, created_at, visit_source, paypal_receiver)
     VALUES (?, ?, ?, ?, ?, ?, 'usd', ?, ?, 'pending', ?, ?, ?)`,
    [
      id,
      input.creatorId,
      input.stripeMode,
      input.method ?? "stripe",
      input.units,
      input.amountCents,
      input.supporterName,
      input.message,
      Date.now(),
      input.visitSource ?? null,
      input.paypalReceiver ?? null,
    ],
  );
  return id;
}

export async function getPaypalDonation(
  id: string,
): Promise<{ id: string; creatorId: string; status: string; units: number; amountCents: number; receiver: string | null } | null> {
  const rs = await query("SELECT id, creator_id, status, units, amount_cents, paypal_receiver FROM donations WHERE id = ? AND method = 'paypal'", [id]);
  const row = rs.rows[0];
  return row
    ? {
        id: String(row.id), creatorId: String(row.creator_id), status: String(row.status), units: Number(row.units),
        amountCents: Number(row.amount_cents), receiver: str(row.paypal_receiver),
      }
    : null;
}

/** Marks a PayPal donation paid with the amount PayPal reports. Returns false if already paid or the txn is taken. */
export async function markPaypalPaid(id: string, txnId: string, amountCents: number, units: number): Promise<boolean> {
  const now = Date.now();
  // The webhook event is enqueued by this same statement (src/lib/webhook-events.ts).
  const rs = await query(
    `WITH moved AS (
       UPDATE donations SET status = 'paid', paid_at = ?, tx_hash = ?, amount_cents = ?, units = ?
       WHERE id = ? AND method = 'paypal' AND status IN ('pending', 'expired')
         AND NOT EXISTS (SELECT 1 FROM donations WHERE tx_hash = ?)
       RETURNING ${SUPPORT_RETURNING}
     ), ${enqueueWebhooksCte("support.confirmed")}
     SELECT id FROM moved`,
    [now, txnId, amountCents, units, id, txnId, now],
  );
  // A refund can arrive before the payment it refunds. Also run when nothing moved: a retry may still owe this step.
  await applyPaypalRefunds(txnId);
  return rs.rows.length > 0;
}

/**
 * Records a second payment made through a checkout that was already paid (the supporter went back, or shared the link)
 * as its own support. Money moved again, so it counts again; the message was already said, so it isn't repeated. The
 * unique tx_hash makes each PayPal transaction count once, whatever it was recorded as and also after a refund.
 */
export async function recordRepeatPaypal(id: string, txnId: string, amountCents: number, units: number): Promise<boolean> {
  const now = Date.now();
  const rs = await query(
    `WITH moved AS (
       INSERT INTO donations (id, creator_id, stripe_mode, method, tx_hash, units, amount_cents, currency, supporter_name, message, status, created_at, paid_at, visit_source)
       SELECT ?::text, creator_id, stripe_mode, method, ?::text, ?::int, ?::int, currency, supporter_name, '', 'paid', ?::bigint, ?::bigint, visit_source
       FROM donations WHERE id = ? AND method = 'paypal' AND status IN ('paid', 'failed') AND tx_hash IS NOT NULL
       ON CONFLICT (tx_hash) DO NOTHING
       RETURNING ${SUPPORT_RETURNING}
     ), ${enqueueWebhooksCte("support.confirmed")}
     SELECT id FROM moved`,
    [newId(), txnId, units, amountCents, now, now, id, now],
  );
  // As in markPaypalPaid: its refund can be here already.
  await applyPaypalRefunds(txnId);
  return rs.rows.length > 0;
}

/** Whether a PayPal transaction is on record, counted or refunded since. */
export async function paypalTxnRecorded(txnId: string): Promise<boolean> {
  return (await query("SELECT 1 FROM donations WHERE tx_hash = ? LIMIT 1", [txnId])).rows.length > 0;
}

/** "Everything", for a refund or reversal whose amount isn't known. */
const WHOLE_PAYMENT = 2_147_483_647;
/** How the id of such a refund starts, so nobody takes WHOLE_PAYMENT for an amount PayPal reported. */
export const UNREAD_REFUND = "whole:";

/**
 * Takes a PayPal refund or reversal of `txnId` off the support. `refundId` is PayPal's txn_id of the refund, so a
 * redelivery counts once. Recording and applying are separate statements on purpose: whichever of this and
 * markPaypalPaid commits last sees the other, so neither order loses the refund.
 */
export async function markPaypalReversed(txnId: string, refundId = `${UNREAD_REFUND}${txnId}`, cents = WHOLE_PAYMENT) {
  await query(
    `INSERT INTO paypal_refunds (refund_txn_id, parent_txn_id, cents, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (refund_txn_id) DO NOTHING`,
    [refundId, txnId, Math.min(cents, WHOLE_PAYMENT), Date.now()],
  );
  await applyPaypalRefunds(txnId);
}

/**
 * Subtracts the recorded refunds that haven't been yet, claiming them in the same statement. A partly refunded support
 * stays paid with what is left, and tokens in proportion (never under 1M). Once nothing is left it stops counting and
 * keeps its last amount, and only then are integrations told it was reversed.
 */
async function applyPaypalRefunds(txnId: string) {
  const now = Date.now();
  const whole = "t.back >= d.amount_cents";
  const left = `GREATEST(1, ROUND((d.units + d.refunded_units)::numeric * (d.amount_cents - t.back) / (d.amount_cents + d.refunded_cents)))::int`;
  await query(
    `WITH claimed AS (
       UPDATE paypal_refunds r SET applied_at = ?
       WHERE r.parent_txn_id = ? AND r.applied_at IS NULL
         AND EXISTS (SELECT 1 FROM donations d WHERE d.tx_hash = r.parent_txn_id AND d.method = 'paypal' AND d.status = 'paid')
       RETURNING r.cents
     ),
     total AS (SELECT SUM(cents) AS back FROM claimed),
     updated AS (
       UPDATE donations d SET
         status = CASE WHEN ${whole} THEN 'failed' ELSE 'paid' END,
         amount_cents = CASE WHEN ${whole} THEN d.amount_cents ELSE (d.amount_cents - t.back)::int END,
         refunded_cents = CASE WHEN ${whole} THEN d.refunded_cents ELSE (d.refunded_cents + t.back)::int END,
         units = CASE WHEN ${whole} THEN d.units ELSE ${left} END,
         refunded_units = CASE WHEN ${whole} THEN d.refunded_units ELSE d.units + d.refunded_units - ${left} END
       FROM total t
       WHERE t.back IS NOT NULL AND d.method = 'paypal' AND d.tx_hash = ? AND d.status = 'paid'
       RETURNING d.status, ${SUPPORT_RETURNING.split(", ").map((c) => `d.${c}`).join(", ")}
     ),
     moved AS (SELECT * FROM updated WHERE status = 'failed'),
     ${enqueueWebhooksCte("support.reversed")}
     SELECT id FROM moved`,
    [now, txnId, txnId, now],
  );
}

/**
 * Records a verified on-chain USDC payment as paid (counted with live-mode money).
 * Returns false if this transaction was already claimed.
 */
export async function recordUsdcDonation(input: {
  creatorId: string;
  txHash: string;
  units: number;
  amountCents: number;
  supporterName: string;
  message: string;
  visitSource?: string | null;
}): Promise<boolean> {
  const now = Date.now();
  const rs = await query(
    `WITH moved AS (
       INSERT INTO donations (id, creator_id, stripe_mode, method, tx_hash, units, amount_cents, currency, supporter_name, message, status, created_at, paid_at, visit_source)
       VALUES (?, ?, 'live', 'usdc', ?, ?, ?, 'usd', ?, ?, 'paid', ?, ?, ?)
       ON CONFLICT (tx_hash) DO NOTHING
       RETURNING ${SUPPORT_RETURNING}
     ), ${enqueueWebhooksCte("support.confirmed")}
     SELECT id FROM moved`,
    [newId(), input.creatorId, input.txHash, input.units, input.amountCents, input.supporterName, input.message, now, now, input.visitSource ?? null, now],
  );
  return rs.rows.length > 0;
}

export async function attachSession(id: string, sessionId: string) {
  await query("UPDATE donations SET stripe_session_id = ? WHERE id = ?", [sessionId, id]);
}

/** Returns true only the first time a donation flips to paid. */
export async function markPaid(id: string, paymentIntent: string | null = null): Promise<boolean> {
  const now = Date.now();
  // One recovered after it expired counts from its checkout (at most 24h before the payment), not from today.
  const rs = await query(
    `WITH moved AS (
       UPDATE donations SET status = 'paid', paid_at = CASE WHEN status = 'expired' THEN created_at ELSE ?::bigint END,
         stripe_payment_intent = ?
       WHERE id = ? AND status IN ('pending', 'expired')
       RETURNING ${SUPPORT_RETURNING}
     ), ${enqueueWebhooksCte("support.confirmed")}
     SELECT id FROM moved`,
    [now, paymentIntent, id, now],
  );
  return rs.rows.length > 0;
}

/**
 * Confirmed Stripe payments to ask about refunds, least recently asked first. Fully refunded ones too: a refund can
 * still fail and leave the money with the creator. Payments of creators whose key may not read refunds are left out
 * until `deniedBefore`, so they can't hold back the others. `creatorId = null` means all creators.
 */
export async function listRefundsDue(
  creatorId: string | null,
  { paidSince, checkedBefore, deniedBefore, limit }: { paidSince: number; checkedBefore: number; deniedBefore: number; limit: number },
): Promise<Donation[]> {
  const rs = await query(
    `SELECT d.* FROM donations d JOIN users u ON u.id = d.creator_id
     WHERE (?::text IS NULL OR d.creator_id = ?) AND d.method = 'stripe' AND d.stripe_session_id IS NOT NULL
       AND (d.status = 'paid' OR (d.status = 'failed' AND d.paid_at IS NOT NULL))
       AND COALESCE(d.paid_at, d.created_at) >= ? AND COALESCE(d.stripe_refund_checked_at, 0) < ?
       AND u.stripe_key_enc IS NOT NULL AND u.stripe_mode = d.stripe_mode AND COALESCE(u.stripe_refunds_denied_at, 0) < ?
     ORDER BY d.stripe_refund_checked_at ASC NULLS FIRST, d.created_at ASC LIMIT ?`,
    [creatorId, creatorId, paidSince, checkedBefore, deniedBefore, limit],
  );
  return rs.rows.map(mapDonation);
}

/** Moves a payment's refund check from `from` to `to`. Only one of several requests that saw the same `from` gets true. */
export async function claimRefundCheck(id: string, from: number | null, to: number | null): Promise<boolean> {
  const rs = await query(
    "UPDATE donations SET stripe_refund_checked_at = ? WHERE id = ? AND stripe_refund_checked_at IS NOT DISTINCT FROM ?::bigint",
    [to, id, from],
  );
  return rs.rowsAffected > 0;
}

export async function setStripePaymentIntent(id: string, paymentIntent: string) {
  await query("UPDATE donations SET stripe_payment_intent = ? WHERE id = ?", [paymentIntent, id]);
}

/**
 * Sets how much of a Stripe payment went back in total, as Stripe reports it now, so asking again changes nothing and
 * a refund that failed is undone. What it does to the support is the same as for PayPal (applyPaypalRefunds).
 * `claim` is the caller's claimRefundCheck: an answer overtaken by a newer check is dropped.
 */
export async function setStripeRefunded(id: string, cents: number, claim: number) {
  const sent = "(d.amount_cents + d.refunded_cents)";
  const tokens = "(d.units + d.refunded_units)";
  const left = `CASE WHEN r.back = 0 THEN ${tokens} ELSE GREATEST(1, ROUND(${tokens}::numeric * (${sent} - r.back) / ${sent}))::int END`;
  const whole = `r.back >= ${sent}`;
  await query(
    `WITH before AS (SELECT id, status FROM donations WHERE id = ?),
     updated AS (
       UPDATE donations d SET
         status = CASE WHEN ${whole} THEN 'failed' ELSE 'paid' END,
         amount_cents = CASE WHEN ${whole} THEN d.amount_cents ELSE ${sent} - r.back END,
         refunded_cents = CASE WHEN ${whole} THEN d.refunded_cents ELSE r.back END,
         units = CASE WHEN ${whole} THEN d.units ELSE ${left} END,
         refunded_units = CASE WHEN ${whole} THEN d.refunded_units ELSE ${tokens} - ${left} END
       FROM before b, (SELECT ?::int AS back) r
       WHERE d.id = b.id AND d.method = 'stripe' AND d.stripe_refund_checked_at = ?
         AND (d.status = 'paid' OR (d.status = 'failed' AND d.paid_at IS NOT NULL))
       RETURNING b.status AS was, d.status, ${SUPPORT_RETURNING.split(", ").map((c) => `d.${c}`).join(", ")}
     ),
     moved AS (SELECT * FROM updated WHERE status = 'failed' AND was = 'paid'),
     ${enqueueWebhooksCte("support.reversed")}
     SELECT id FROM moved`,
    [id, Math.min(cents, WHOLE_PAYMENT), claim, Date.now()],
  );
}

export async function markStatus(id: string, status: "expired" | "failed") {
  await query("UPDATE donations SET status = ? WHERE id = ? AND status = 'pending'", [status, id]);
}

export async function getDonationBySessionId(sessionId: string): Promise<Donation | null> {
  const rs = await query("SELECT * FROM donations WHERE stripe_session_id = ?", [sessionId]);
  return rs.rows[0] ? mapDonation(rs.rows[0]) : null;
}

/** Paid donations, newest first. `mode = null` returns both test and live. */
export async function listRecentPaid(creatorId: string, mode: StripeMode | null, limit: number): Promise<Donation[]> {
  const rs = mode
    ? await query(
        "SELECT * FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ? ORDER BY paid_at DESC LIMIT ?",
        [creatorId, mode, limit],
      )
    : await query(
        "SELECT * FROM donations WHERE creator_id = ? AND status = 'paid' ORDER BY paid_at DESC LIMIT ?",
        [creatorId, limit],
      );
  return rs.rows.map(mapDonation);
}

export async function getStats(creatorId: string, mode: StripeMode): Promise<Stats> {
  const rs = await query(
    `SELECT COALESCE(SUM(units), 0) AS units, COALESCE(SUM(amount_cents), 0) AS cents, COUNT(*) AS supporters
     FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ?`,
    [creatorId, mode],
  );
  const row = rs.rows[0];
  return {
    units: num(row?.units) ?? 0,
    cents: num(row?.cents) ?? 0,
    supporters: num(row?.supporters) ?? 0,
  };
}

/** Tokens (in millions) paid since `since`, counted like the page's other stats. Drives the goal bar. */
export async function unitsSince(creatorId: string, mode: StripeMode, since: number, until = Infinity): Promise<number> {
  const rs = await query(
    `SELECT COALESCE(SUM(units), 0) AS units FROM donations
     WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ? AND COALESCE(paid_at, created_at) >= ?
       AND COALESCE(paid_at, created_at) < ?`,
    [creatorId, mode, since, Math.min(until, Number.MAX_SAFE_INTEGER)],
  );
  return num(rs.rows[0]?.units) ?? 0;
}

/**
 * Progress toward the creator's goal, for every place that shows it. A one-time goal counts since it was set; a
 * monthly goal counts the current calendar month in UTC, so it "resets" by the clock and needs no job or counter.
 */
export async function goalReached(
  c: Pick<User, "id" | "stripeKeyEnc" | "stripeMode" | "usdcAddress" | "paypalEmail" | "goalUnits" | "goalStartedAt" | "goalPeriod">,
  now = Date.now(),
): Promise<number> {
  if (c.goalUnits === null || c.goalStartedAt === null) return 0;
  const mode = pageMode(c);
  if (c.goalPeriod !== "monthly") return unitsSince(c.id, mode, c.goalStartedAt);
  const d = new Date(now);
  return unitsSince(c.id, mode, Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
}

const DAY_MS = 86_400_000;

/** Money, tokens and payments in one day or month. `start` is the bucket's first millisecond (UTC). */
export type Bucket = { start: number; cents: number; units: number; count: number };
export type EarningsHistory = { days: Bucket[]; months: Bucket[] };

export const HISTORY_DAYS = 60;
export const HISTORY_MONTHS = 24;

/**
 * Paid support per UTC day for the last 60 days and per UTC month for the last 24 months, oldest first, empty
 * buckets included. Twice the dashboard's longest view, so each range can be compared with the one before it.
 */
export async function earningsHistory(creatorId: string, mode: StripeMode, now = Date.now()): Promise<EarningsHistory> {
  const today = Math.floor(now / DAY_MS);
  const firstDay = today - HISTORY_DAYS + 1;
  const d = new Date(now);
  const monthStarts = Array.from({ length: HISTORY_MONTHS }, (_, i) =>
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - HISTORY_MONTHS + 1 + i, 1),
  );

  // One row per UTC day with support, however many payments it had; the months are added up from the days.
  const rs = await query(
    `SELECT COALESCE(paid_at, created_at) / ${DAY_MS} AS day, SUM(amount_cents) AS cents, SUM(units) AS units, COUNT(*) AS count
     FROM donations
     WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ? AND COALESCE(paid_at, created_at) >= ?
     GROUP BY 1`,
    [creatorId, mode, monthStarts[0]],
  );

  const days: Bucket[] = Array.from({ length: HISTORY_DAYS }, (_, i) => ({ start: (firstDay + i) * DAY_MS, cents: 0, units: 0, count: 0 }));
  const months: Bucket[] = monthStarts.map((start) => ({ start, cents: 0, units: 0, count: 0 }));
  for (const row of rs.rows) {
    const day = num(row.day) ?? 0;
    const add = (b: Bucket | undefined) => {
      if (!b) return;
      b.cents += num(row.cents) ?? 0;
      b.units += num(row.units) ?? 0;
      b.count += num(row.count) ?? 0;
    };
    add(days[day - firstDay]);
    const date = new Date(day * DAY_MS);
    add(months[(date.getUTCFullYear() - d.getUTCFullYear()) * 12 + date.getUTCMonth() - d.getUTCMonth() + HISTORY_MONTHS - 1]);
  }
  return { days, months };
}

/**
 * Pending donations with a Stripe session, least recently asked about first, then oldest first, so ones that stay
 * unpaid can't hold back the others. `creatorId = null` means all creators.
 */
export async function listPending(creatorId: string | null, since: number, limit: number): Promise<Donation[]> {
  const rs = creatorId
    ? await query(
        `SELECT * FROM donations WHERE creator_id = ? AND status = 'pending' AND stripe_session_id IS NOT NULL
         AND created_at >= ? ORDER BY stripe_checked_at ASC NULLS FIRST, created_at ASC LIMIT ?`,
        [creatorId, since, limit],
      )
    : await query(
        `SELECT * FROM donations WHERE status = 'pending' AND stripe_session_id IS NOT NULL
         AND created_at >= ? ORDER BY stripe_checked_at ASC NULLS FIRST, created_at ASC LIMIT ?`,
        [since, limit],
      );
  return rs.rows.map(mapDonation);
}

/** Stripe Checkout sessions expire after 24h, so anything older than the window is abandoned. */
export async function expireStale(before: number) {
  await query("UPDATE donations SET status = 'expired' WHERE status = 'pending' AND created_at < ?", [before]);
}

/** Longer than the 30 days in which a checkout that expired unconfirmed is still asked about (src/lib/reconcile.ts). */
const UNPAID_RETENTION_MS = 35 * DAY_MS;

/**
 * Deletes checkouts nobody paid, with the name and message typed for them. A row with a tx_hash was paid once and then
 * refunded: it stays, so its transaction can't count again. Run by the daily cron.
 */
export async function pruneUnpaidDonations(now = Date.now()): Promise<number> {
  const rs = await query(
    "DELETE FROM donations WHERE status IN ('pending', 'expired', 'failed') AND tx_hash IS NULL AND paid_at IS NULL AND created_at < ?",
    [now - UNPAID_RETENTION_MS],
  );
  return rs.rowsAffected;
}

/**
 * Checkouts we expired by age without Stripe having said so: any of them may have been paid. Least recently asked
 * first, at most once a day each.
 */
export async function listExpiredUnconfirmed(since: number, checkedBefore: number, limit: number): Promise<Donation[]> {
  const rs = await query(
    `SELECT * FROM donations
     WHERE status = 'expired' AND stripe_session_id IS NOT NULL AND stripe_closed_at IS NULL AND created_at >= ?
       AND COALESCE(stripe_checked_at, 0) < ?
     ORDER BY stripe_checked_at ASC NULLS FIRST, created_at ASC LIMIT ?`,
    [since, checkedBefore, limit],
  );
  return rs.rows.map(mapDonation);
}

export async function markStripeChecked(id: string) {
  await query("UPDATE donations SET stripe_checked_at = ? WHERE id = ?", [Date.now(), id]);
}

/** Stripe said the session expired: nothing was paid and nothing will be. */
export async function markStripeClosed(id: string) {
  await query(
    "UPDATE donations SET status = 'expired', stripe_closed_at = ? WHERE id = ? AND status IN ('pending', 'expired')",
    [Date.now(), id],
  );
}

/** Who supported a creator, for the README supporter wall. Names are the most recent first, one per person. */
export type SupporterSummary = {
  /** Distinct named supporters plus every anonymous payment. */
  people: number;
  units: number;
  /** Recent supporter names, one per person (matched case-insensitively), newest first. */
  names: string[];
};

export async function supporterSummary(creatorId: string, mode: StripeMode, limit: number): Promise<SupporterSummary> {
  const [totals, recent] = await Promise.all([
    query(
      `SELECT COUNT(DISTINCT lower(btrim(supporter_name))) FILTER (WHERE btrim(supporter_name) <> '') AS named,
         COUNT(*) FILTER (WHERE btrim(supporter_name) = '') AS anonymous,
         COALESCE(SUM(units), 0) AS units
       FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ?`,
      [creatorId, mode],
    ),
    query(
      `SELECT (array_agg(btrim(supporter_name) ORDER BY COALESCE(paid_at, created_at) DESC))[1] AS name,
         MAX(COALESCE(paid_at, created_at)) AS last_at
       FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ? AND btrim(supporter_name) <> ''
       GROUP BY lower(btrim(supporter_name)) ORDER BY last_at DESC LIMIT ?`,
      [creatorId, mode, limit],
    ),
  ]);
  const row = totals.rows[0];
  return {
    people: (num(row?.named) ?? 0) + (num(row?.anonymous) ?? 0),
    units: num(row?.units) ?? 0,
    names: recent.rows.map((r) => str(r.name) ?? "").filter(Boolean),
  };
}
