// What the admin area reads and changes across all creators. Internal data access: every caller checks isAdmin first.
// Money here is what the creators' own pages count: confirmed live support, less what was refunded. Development accounts
// are left out, as in the registrations (creator-activity.ts).

import { newId } from "./crypto";
import { num, query, str } from "./db";
import { first, hasNul, oneLine } from "./format";
import { CONFIRMED_SQL, STATE_COLUMNS, confirmedState, type ConfirmedPayment, type HistoryMethod } from "./payment-history";

const DAY = 86_400_000;
export const OVERVIEW_DAYS = 30;
/** Alerts older than this aren't shown anywhere in the admin area. */
export const ALERT_WINDOW_MS = 7 * DAY;

export type Change = { now: number; before: number };
export type AdminOverview = {
  /** Confirmed live support in the last OVERVIEW_DAYS, and in as many days before them. */
  cents: Change;
  payments: Change;
  signups: Change;
  alerts: number;
};

export async function adminOverview(now = Date.now()): Promise<AdminOverview> {
  const since = now - OVERVIEW_DAYS * DAY;
  const before = since - OVERVIEW_DAYS * DAY;
  const [money, signups, alerts] = await Promise.all([
    query(
      `SELECT COALESCE(SUM(d.amount_cents) FILTER (WHERE d.paid_at >= ?), 0) AS cents,
         COALESCE(SUM(d.amount_cents) FILTER (WHERE d.paid_at < ?), 0) AS cents_before,
         COUNT(*) FILTER (WHERE d.paid_at >= ?) AS payments, COUNT(*) FILTER (WHERE d.paid_at < ?) AS payments_before
       FROM donations d JOIN users u ON u.id = d.creator_id
       WHERE d.status = 'paid' AND d.stripe_mode = 'live' AND d.paid_at >= ? AND u.auth_id LIKE 'github:%'`,
      [since, since, since, since, before],
    ),
    query(
      `SELECT COUNT(*) FILTER (WHERE created_at >= ?) AS signups, COUNT(*) FILTER (WHERE created_at < ?) AS signups_before
       FROM users WHERE created_at >= ? AND auth_id LIKE 'github:%'`,
      [since, since, before],
    ),
    query("SELECT COUNT(*) AS n FROM ops_events WHERE last_at >= ?", [now - ALERT_WINDOW_MS]),
  ]);
  const m = money.rows[0];
  const s = signups.rows[0];
  return {
    cents: { now: num(m?.cents) ?? 0, before: num(m?.cents_before) ?? 0 },
    payments: { now: num(m?.payments) ?? 0, before: num(m?.payments_before) ?? 0 },
    signups: { now: num(s?.signups) ?? 0, before: num(s?.signups_before) ?? 0 },
    alerts: num(alerts.rows[0]?.n) ?? 0,
  };
}

// Payments of every creator.

/** Which payments: confirmed ones (the default), one kind of them, or checkouts nobody confirmed. */
const PAYMENT_STATES = {
  confirmed: CONFIRMED_SQL,
  refunded: "(donations.status = 'paid' AND donations.refunded_cents > 0)",
  reversed: "(donations.status = 'failed' AND donations.paid_at IS NOT NULL)",
  pending: "donations.status = 'pending'",
  expired: "donations.status = 'expired'",
};
export type PaymentFilter = keyof typeof PAYMENT_STATES;
export const PAYMENT_FILTERS = Object.keys(PAYMENT_STATES) as PaymentFilter[];
const METHODS: HistoryMethod[] = ["stripe", "paypal", "usdc"];
export const PAYMENTS_PAGE_SIZE = 25;
export const PAYMENT_QUERY_MAX = 60;

export type PaymentFilters = { creator: string; state: PaymentFilter; method: HistoryMethod | ""; test: boolean };
export const ALL_PAYMENTS: PaymentFilters = { creator: "", state: "confirmed", method: "", test: false };

/** Query-string values to filters; anything unknown is dropped. "@ada" and "/ada" both mean the creator "ada". */
export function paymentFilters(params: Record<string, string | string[] | undefined>): PaymentFilters {
  const state = first(params.state) ?? "";
  const method = first(params.method) ?? "";
  return {
    creator: oneLine(first(params.creator) ?? "", PAYMENT_QUERY_MAX).replace(/^[@/]+/, "").trim().toLowerCase(),
    state: Object.hasOwn(PAYMENT_STATES, state) ? (state as PaymentFilter) : "confirmed",
    method: METHODS.includes(method as HistoryMethod) ? (method as HistoryMethod) : "",
    test: first(params.mode) === "test",
  };
}

export type AdminPayment = {
  id: string;
  creatorId: string;
  /** The creator's page address, else their GitHub login. */
  creator: string;
  method: HistoryMethod;
  state: ConfirmedPayment["state"] | "pending" | "expired";
  sentCents: number;
  /** Null when what went back isn't known. */
  refundedCents: number | null;
  supporterName: string;
  message: string;
  at: number;
};

/** One page of payments, newest first. `creator` matches a page address or GitHub login exactly. */
export async function listPayments(filters: PaymentFilters = ALL_PAYMENTS, requestedPage = 1, size = PAYMENTS_PAGE_SIZE) {
  const where = ["u.auth_id LIKE 'github:%'", "donations.stripe_mode = ?", PAYMENT_STATES[filters.state]];
  const args: string[] = [filters.test ? "test" : "live"];
  if (filters.method) {
    where.push("donations.method = ?");
    args.push(filters.method);
  }
  if (filters.creator) {
    where.push("(u.username = ? OR lower(u.login) = ?)");
    args.push(filters.creator, filters.creator);
  }
  const from = `FROM donations JOIN users u ON u.id = donations.creator_id WHERE ${where.join(" AND ")}`;
  const sums = (await query(
    `SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents) FILTER (WHERE status = 'paid'), 0) AS cents ${from}`, args,
  )).rows[0];
  const total = num(sums?.n) ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const rs = await query(
    `SELECT donations.id, creator_id, method, supporter_name, message, COALESCE(u.username, u.login, u.id) AS creator,
       COALESCE(paid_at, donations.created_at) AS at, ${STATE_COLUMNS}
     ${from} ORDER BY COALESCE(paid_at, donations.created_at) DESC, donations.id DESC LIMIT ?::int OFFSET ?::int`,
    [...args, size, (page - 1) * size],
  );
  const payments: AdminPayment[] = rs.rows.map((r) => {
    const status = str(r.status);
    return {
      id: String(r.id),
      creatorId: String(r.creator_id),
      creator: String(r.creator),
      method: String(r.method) as HistoryMethod,
      ...confirmedState(r),
      ...(status === "pending" || status === "expired" ? { state: status, refundedCents: 0 } : {}),
      supporterName: (str(r.supporter_name) ?? "").trim(),
      message: (str(r.message) ?? "").trim(),
      at: num(r.at) ?? 0,
    };
  });
  /** `cents` is what still counts of everything that matches, not only this page. */
  return { payments, total, cents: num(sums?.cents) ?? 0, page, pages };
}

// One creator.

export type AdminAction = { id: string; action: string; reason: string; by: string | null; at: number };
export type CreatorExtras = {
  received: { cents: number; payments: number; last: number | null };
  webhooks: { total: number; off: number };
  actions: AdminAction[];
};
export const ACTIONS_SHOWN = 10;

/** What the creator's admin page shows besides the user row, the emails and the visits. */
export async function creatorExtras(userId: string): Promise<CreatorExtras> {
  const [money, hooks, actions] = await Promise.all([
    query(
      `SELECT COALESCE(SUM(amount_cents), 0) AS cents, COUNT(*) AS payments, MAX(paid_at) AS last
       FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = 'live'`,
      [userId],
    ),
    query("SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE NOT enabled) AS off FROM webhook_endpoints WHERE creator_id = ?", [userId]),
    query(
      `SELECT a.id, a.action, a.reason, a.created_at, COALESCE(u.login, u.username) AS by
       FROM admin_actions a LEFT JOIN users u ON u.id = a.admin_id
       WHERE a.user_id = ? ORDER BY a.created_at DESC, a.id LIMIT ?::int`,
      [userId, ACTIONS_SHOWN],
    ),
  ]);
  const m = money.rows[0];
  return {
    received: { cents: num(m?.cents) ?? 0, payments: num(m?.payments) ?? 0, last: num(m?.last) },
    webhooks: { total: num(hooks.rows[0]?.total) ?? 0, off: num(hooks.rows[0]?.off) ?? 0 },
    actions: actions.rows.map((r) => ({
      id: String(r.id), action: String(r.action), reason: str(r.reason) ?? "", by: str(r.by), at: num(r.created_at) ?? 0,
    })),
  };
}

export const REASON_MAX = 300;

/**
 * Takes a creator's page offline, or puts it back, and records it, in one statement. Returns false when nothing changed:
 * no such page, or another admin got there first, so a repeated click leaves one record.
 */
export async function setPageHidden(adminId: string, userId: string, hidden: boolean, reason: string, now = Date.now()): Promise<boolean> {
  if (hasNul(userId)) return false;
  const rs = await query(
    `WITH changed AS (
       UPDATE users SET hidden_at = ?::bigint
       WHERE id = ? AND auth_id LIKE 'github:%' AND username IS NOT NULL AND hidden_at IS ${hidden ? "" : "NOT "}NULL
       RETURNING id
     )
     INSERT INTO admin_actions (id, user_id, admin_id, action, reason, created_at)
     SELECT ?::text, id, ?::text, ?::text, ?::text, ?::bigint FROM changed RETURNING id`,
    [hidden ? now : null, userId, newId(), adminId, hidden ? "hide_page" : "show_page", oneLine(reason, REASON_MAX), now],
  );
  return rs.rows.length > 0;
}

/**
 * Takes the name and message a supporter typed off a payment, for someone who asked us to (Privacy Policy, "Your rights"). The payment itself stays and keeps counting. Can't be undone: the text isn't kept anywhere here.
 * Returns the creator's page address, or null when there was nothing to remove.
 */
export async function removeSupporterText(adminId: string, donationId: string, now = Date.now()): Promise<{ username: string | null } | null> {
  if (hasNul(donationId)) return null;
  const rs = await query(
    `WITH changed AS (
       UPDATE donations SET supporter_name = '', message = ''
       WHERE id = ? AND (supporter_name <> '' OR message <> '') RETURNING creator_id
     ), logged AS (
       INSERT INTO admin_actions (id, user_id, admin_id, action, created_at)
       SELECT ?::text, creator_id, ?::text, 'remove_supporter_text', ?::bigint FROM changed
     )
     SELECT u.username FROM changed JOIN users u ON u.id = changed.creator_id`,
    [donationId, newId(), adminId, now],
  );
  return rs.rows[0] ? { username: str(rs.rows[0].username) } : null;
}
