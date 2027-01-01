// What the admin area reads and changes across all creators. Internal data access: every caller checks isAdmin first.
// Money here is what the creators' own pages count: confirmed live support, less what was refunded. Development accounts
// are left out, as in the registrations (creator-activity.ts).

import { newId } from "./crypto";
import { num, query, str, type Row } from "./db";
import { first, hasNul, oneLine } from "./format";
import { CONFIRMED_SQL, STATE_COLUMNS, confirmedState, type ConfirmedPayment, type HistoryMethod } from "./payment-history";
import { ANALYTICS_RANGES, DAY_MS, rangeStarts, type AnalyticsRange } from "./page-visits";

/** Alerts older than this aren't shown anywhere in the admin area. */
export const ALERT_WINDOW_MS = 7 * DAY_MS;
export const TOP_CREATORS = 5;
/** When a payment counts, as on the creators' own pages: some early ones have no paid_at. */
const PAID_AT = "COALESCE(d.paid_at, d.created_at)";

/** One day or month (UTC), and the one at the same place in the range before. */
export type OverviewPoint = { start: number; now: number; before: number };
export type OverviewSeries = { now: number; before: number; points: OverviewPoint[] };
export type TopCreator = { id: string; name: string; username: string | null; avatarUrl: string | null; cents: number };
export type AdminOverview = {
  cents: OverviewSeries;
  payments: OverviewSeries;
  signups: OverviewSeries;
  /** Visitors of every creator's page, counted once a day per page. */
  visitors: OverviewSeries;
  /** Who received the most in the range. */
  top: TopCreator[];
  alerts: number;
};

/** "7d", "30d" or "12m" from the address; 30 days when it is anything else. */
export const overviewRange = (value: string | undefined): AnalyticsRange =>
  ANALYTICS_RANGES.find((range) => range.key === value)?.key ?? "30d";

/** The start page's numbers for a range of whole UTC days or months that ends today, against the range before. */
export async function adminOverview(range: AnalyticsRange = "30d", now = Date.now()): Promise<AdminOverview> {
  const { starts, previousStarts, from, previousFrom } = rangeStarts(range, now);
  const day = (column: string) => `(${column} / ${DAY_MS}) * ${DAY_MS}`;
  const [money, signups, visits, top, alerts] = await Promise.all([
    query(
      `SELECT ${day(PAID_AT)} AS day, SUM(d.amount_cents) AS cents, COUNT(*) AS payments
       FROM donations d JOIN users u ON u.id = d.creator_id
       WHERE d.status = 'paid' AND d.stripe_mode = 'live' AND ${PAID_AT} >= ? AND u.auth_id LIKE 'github:%' GROUP BY 1`,
      [previousFrom],
    ),
    query(`SELECT ${day("created_at")} AS day, COUNT(*) AS signups FROM users WHERE created_at >= ? AND auth_id LIKE 'github:%' GROUP BY 1`, [previousFrom]),
    query(
      `SELECT v.day, SUM(v.visitors) AS visitors FROM page_visits v JOIN users u ON u.id = v.creator_id
       WHERE v.day >= ? AND u.auth_id LIKE 'github:%' GROUP BY v.day`,
      [previousFrom],
    ),
    query(
      `SELECT u.id, u.display_name, u.login, u.username, u.avatar_url, SUM(d.amount_cents) AS cents
       FROM donations d JOIN users u ON u.id = d.creator_id
       WHERE d.status = 'paid' AND d.stripe_mode = 'live' AND ${PAID_AT} >= ? AND u.auth_id LIKE 'github:%'
       GROUP BY u.id HAVING SUM(d.amount_cents) > 0 ORDER BY cents DESC, u.id LIMIT ?::int`,
      [from, TOP_CREATORS],
    ),
    query("SELECT COUNT(*) AS n FROM ops_events WHERE last_at >= ?", [now - ALERT_WINDOW_MS]),
  ]);
  const series = (rows: Row[], column: string): OverviewSeries => {
    const points = starts.map((start) => ({ start, now: 0, before: 0 }));
    const sums = { now: 0, before: 0 };
    for (const row of rows) {
      const at = num(row.day) ?? 0;
      const part = at >= from ? "now" : "before";
      // The last day or month that starts on or before this day.
      const index = (part === "now" ? starts : previousStarts).findLastIndex((start) => start <= at);
      if (index < 0) continue;
      const value = num(row[column]) ?? 0;
      points[index][part] += value;
      sums[part] += value;
    }
    return { ...sums, points };
  };
  return {
    cents: series(money.rows, "cents"),
    payments: series(money.rows, "payments"),
    signups: series(signups.rows, "signups"),
    visitors: series(visits.rows, "visitors"),
    top: top.rows.map((r) => ({
      id: String(r.id), name: str(r.display_name) || str(r.login) || str(r.username) || "Creator",
      username: str(r.username), avatarUrl: str(r.avatar_url), cents: num(r.cents) ?? 0,
    })),
    alerts: num(alerts.rows[0]?.n) ?? 0,
  };
}

/** How many alerts the menu shows. */
export async function alertCount(now = Date.now()): Promise<number> {
  return num((await query("SELECT COUNT(*) AS n FROM ops_events WHERE last_at >= ?", [now - ALERT_WINDOW_MS])).rows[0]?.n) ?? 0;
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

/** What someone typed to find a creator: "@ada" and "/ada" both mean "ada". */
export const creatorQuery = (value: string | string[] | undefined) =>
  oneLine(first(value) ?? "", PAYMENT_QUERY_MAX).replace(/^[@/]+/, "").trim().toLowerCase();

/** Query-string values to filters; anything unknown is dropped. */
export function paymentFilters(params: Record<string, string | string[] | undefined>): PaymentFilters {
  const state = first(params.state) ?? "";
  const method = first(params.method) ?? "";
  return {
    creator: creatorQuery(params.creator),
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
  creatorName: string;
  creatorAvatar: string | null;
  method: HistoryMethod;
  state: ConfirmedPayment["state"] | "pending" | "expired";
  sentCents: number;
  /** Null when what went back isn't known. */
  refundedCents: number | null;
  supporterName: string;
  message: string;
  at: number;
};

/**
 * One page of payments, newest first. `creator` matches a page address or GitHub login exactly, which can be two
 * accounts: one's address can be the other's login. `creatorId` is one account, whatever `creator` says.
 */
export async function listPayments(filters: PaymentFilters & { creatorId?: string } = ALL_PAYMENTS, requestedPage = 1, size = PAYMENTS_PAGE_SIZE) {
  const where = ["u.auth_id LIKE 'github:%'", "donations.stripe_mode = ?"];
  const args: string[] = [filters.test ? "test" : "live"];
  if (filters.method) {
    where.push("donations.method = ?");
    args.push(filters.method);
  }
  if (filters.creatorId) {
    where.push("u.id = ?");
    args.push(filters.creatorId);
  } else if (filters.creator) {
    where.push("(u.username = ? OR lower(u.login) = ?)");
    args.push(filters.creator, filters.creator);
  }
  const from = `FROM donations JOIN users u ON u.id = donations.creator_id WHERE ${where.join(" AND ")}`;
  const sums = (await query(
    `SELECT ${PAYMENT_FILTERS.map((state) => `COUNT(*) FILTER (WHERE ${PAYMENT_STATES[state]}) AS n_${state}`).join(", ")},
       COALESCE(SUM(amount_cents) FILTER (WHERE status = 'paid' AND ${PAYMENT_STATES[filters.state]}), 0) AS cents ${from}`, args,
  )).rows[0];
  const counts = Object.fromEntries(PAYMENT_FILTERS.map((state) => [state, num(sums?.[`n_${state}`]) ?? 0])) as Record<PaymentFilter, number>;
  const total = counts[filters.state];
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const rs = await query(
    `SELECT donations.id, creator_id, method, supporter_name, message, COALESCE(u.username, u.login, u.id) AS creator, u.display_name, u.avatar_url,
       COALESCE(paid_at, donations.created_at) AS at, ${STATE_COLUMNS}
     ${from} AND ${PAYMENT_STATES[filters.state]} ORDER BY COALESCE(paid_at, donations.created_at) DESC, donations.id DESC LIMIT ?::int OFFSET ?::int`,
    [...args, size, (page - 1) * size],
  );
  const payments: AdminPayment[] = rs.rows.map((r) => {
    const status = str(r.status);
    return {
      id: String(r.id),
      creatorId: String(r.creator_id),
      creator: String(r.creator),
      creatorName: str(r.display_name) || String(r.creator),
      creatorAvatar: str(r.avatar_url),
      method: String(r.method) as HistoryMethod,
      ...confirmedState(r),
      ...(status === "pending" || status === "expired" ? { state: status, refundedCents: 0 } : {}),
      supporterName: (str(r.supporter_name) ?? "").trim(),
      message: (str(r.message) ?? "").trim(),
      at: num(r.at) ?? 0,
    };
  });
  /** `cents` is what still counts of everything that matches, not only this page; `counts` is per status. */
  return { payments, counts, total, cents: num(sums?.cents) ?? 0, page, pages };
}

// One creator.

export type AdminAction = { id: string; action: string; reason: string; by: string | null; at: number };
export type CreatorExtras = {
  received: { cents: number; payments: number; last: number | null };
  /** Support per UTC day for the last 30, oldest first. */
  days: { start: number; cents: number }[];
  webhooks: { total: number; off: number };
  /** Reports about the page that nobody has decided on. */
  openReports: number;
  actions: AdminAction[];
};
export const ACTIONS_SHOWN = 10;

/** What the creator's admin page shows besides the user row, the emails and the visits. */
export async function creatorExtras(userId: string, now = Date.now()): Promise<CreatorExtras> {
  const { starts, from } = rangeStarts("30d", now);
  const [money, daily, hooks, actions, reports] = await Promise.all([
    query(
      `SELECT COALESCE(SUM(amount_cents), 0) AS cents, COUNT(*) AS payments, MAX(COALESCE(paid_at, created_at)) AS last
       FROM donations WHERE creator_id = ? AND status = 'paid' AND stripe_mode = 'live'`,
      [userId],
    ),
    query(
      `SELECT (COALESCE(paid_at, created_at) / ${DAY_MS}) * ${DAY_MS} AS day, SUM(amount_cents) AS cents FROM donations
       WHERE creator_id = ? AND status = 'paid' AND stripe_mode = 'live' AND COALESCE(paid_at, created_at) >= ? GROUP BY 1`,
      [userId, from],
    ),
    query("SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE NOT enabled) AS off FROM webhook_endpoints WHERE creator_id = ?", [userId]),
    query(
      `SELECT a.id, a.action, a.reason, a.created_at, COALESCE(u.login, u.username) AS by
       FROM admin_actions a LEFT JOIN users u ON u.id = a.admin_id
       WHERE a.user_id = ? ORDER BY a.created_at DESC, a.id LIMIT ?::int`,
      [userId, ACTIONS_SHOWN],
    ),
    query("SELECT COUNT(*) AS n FROM profile_reports WHERE user_id = ? AND status = 'open'", [userId]),
  ]);
  const m = money.rows[0];
  const byDay = new Map(daily.rows.map((r) => [num(r.day), num(r.cents) ?? 0]));
  return {
    days: starts.map((start) => ({ start, cents: byDay.get(start) ?? 0 })),
    received: { cents: num(m?.cents) ?? 0, payments: num(m?.payments) ?? 0, last: num(m?.last) },
    webhooks: { total: num(hooks.rows[0]?.total) ?? 0, off: num(hooks.rows[0]?.off) ?? 0 },
    openReports: num(reports.rows[0]?.n) ?? 0,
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

/** Switches a creator's own look off or back on, and records it. Like setPageHidden: false when nothing changed. */
export async function setLookOff(adminId: string, userId: string, off: boolean, reason: string, now = Date.now()): Promise<boolean> {
  if (hasNul(userId)) return false;
  const rs = await query(
    `WITH changed AS (
       UPDATE users SET look_off_at = ?::bigint
       WHERE id = ? AND auth_id LIKE 'github:%' AND look_off_at IS ${off ? "" : "NOT "}NULL${off ? " AND look IS NOT NULL" : ""}
       RETURNING id
     )
     INSERT INTO admin_actions (id, user_id, admin_id, action, reason, created_at)
     SELECT ?::text, id, ?::text, ?::text, ?::text, ?::bigint FROM changed RETURNING id`,
    [off ? now : null, userId, newId(), adminId, off ? "look_off" : "look_on", oneLine(reason, REASON_MAX), now],
  );
  return rs.rows.length > 0;
}

/**
 * Takes the name and message a supporter typed off a payment, for someone who asked us to (Privacy Policy, "Your rights"). The payment itself stays and keeps counting.
 * The copy in the USDC payment's record goes too. The one in the creator's webhook events goes with the event, after 30
 * days at most (webhook-delivery.ts). Can't be undone.
 * Returns the creator's page address, or null when there was nothing to remove.
 */
export async function removeSupporterText(adminId: string, donationId: string, now = Date.now()): Promise<{ username: string | null } | null> {
  if (hasNul(donationId)) return null;
  const rs = await query(
    `WITH changed AS (
       UPDATE donations SET supporter_name = '', message = ''
       WHERE id = ? AND (supporter_name <> '' OR message <> '') RETURNING id, creator_id, tx_hash
     ), usdc AS (
       UPDATE usdc_payments p SET supporter_name = '', message = ''
       FROM changed WHERE p.creator_id = changed.creator_id AND p.tx_hash = changed.tx_hash
     ), logged AS (
       INSERT INTO admin_actions (id, user_id, admin_id, action, created_at)
       SELECT ?::text, creator_id, ?::text, 'remove_supporter_text', ?::bigint FROM changed
     )
     SELECT u.username FROM changed JOIN users u ON u.id = changed.creator_id`,
    [donationId, newId(), adminId, now],
  );
  return rs.rows[0] ? { username: str(rs.rows[0].username) } : null;
}

/** Hides several pages for one reason, each with its own record. Pages already hidden are skipped. Returns how many it hid. */
export async function hidePages(adminId: string, userIds: string[], reason: string, now = Date.now()): Promise<number> {
  let hidden = 0;
  for (const id of new Set(userIds)) if (await setPageHidden(adminId, id, true, reason, now)) hidden++;
  return hidden;
}
