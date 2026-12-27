import { sign } from "./crypto";
import { num, query } from "./db";
import { clientIp } from "./page-visits";

// Starting a checkout needs no account, stores a row and, for cards, opens a session in the creator's Stripe account.
// So one address can start only so many. Nothing is limited per creator: anyone could use that up and keep the
// creator's supporters from paying.

const HOUR_MS = 3_600_000;
/** Checkouts one address can start in a clock hour, over all pages and methods. A shared office or campus fits. */
export const CHECKOUTS_PER_HOUR = 30;

const hourStart = (ms: number) => Math.floor(ms / HOUR_MS) * HOUR_MS;

/**
 * Counts a checkout about to start and says whether it may. The address is stored only as a keyed hash that changes
 * every hour. One statement, so parallel requests each get their own number. Without an address there is no limit.
 */
export async function takeCheckout(headers: Headers, now = Date.now()): Promise<boolean> {
  const ip = clientIp(headers);
  if (!ip) return true;
  const hour = hourStart(now);
  const rs = await query(
    `INSERT INTO checkout_limits (key, hour, count) VALUES (?, ?, 1)
     ON CONFLICT (key) DO UPDATE SET count = checkout_limits.count + 1
     RETURNING count`,
    [sign(`checkout-limit:${hour}:${ip}`), hour],
  );
  return (num(rs.rows[0]?.count) ?? 0) <= CHECKOUTS_PER_HOUR;
}

/** Deletes the counts of hours that are over. Run by the daily cron. */
export async function pruneCheckoutLimits(now = Date.now()) {
  await query("DELETE FROM checkout_limits WHERE hour < ?", [hourStart(now)]);
}
