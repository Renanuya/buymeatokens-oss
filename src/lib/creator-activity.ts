import { num, query, str } from "./db";
import { first, hasNul, oneLine } from "./format";
import type { CreatorReadmeSummary } from "./readme-status";
import { DAY_MS } from "./page-visits";
import { csvField } from "./payment-export";
import { USDC_PAUSED } from "./usdc-status";

/** What was copied from the dashboard: the button badge, a compact badge (pill or flat), or the supporter wall. */
export type BadgeCopyKind = "button" | "compact" | "wall";
export const REGISTRATIONS_PAGE_SIZE = 25;
export const WEEKS = 12;

export async function recordBadgeCopy(userId: string, style: BadgeCopyKind): Promise<void> {
  const now = Date.now();
  await query(
    `INSERT INTO badge_copy_stats (user_id, style, copy_count, first_copied_at, last_copied_at)
     VALUES (?, ?, 1, ?, ?)
     ON CONFLICT (user_id, style) DO UPDATE SET
       copy_count = badge_copy_stats.copy_count + 1,
       last_copied_at = excluded.last_copied_at`,
    [userId, style, now, now],
  );
}

export type Registration = {
  id: string;
  login: string | null;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  createdAt: number;
  badgeCopies: number;
  buttonCopies: number;
  compactCopies: number;
  wallCopies: number;
  lastCopiedAt: number | null;
  welcomeStatus: string | null;
  setupDoneAt: number | null;
  hiddenAt: number | null;
  /** The first setup step still missing, in the order a creator does them. */
  missing: "page" | "project" | "payment" | null;
  /** Confirmed live support, less what was refunded. */
  receivedCents: number;
  /** When the last of it was paid. */
  lastPaidAt: number | null;
  /** The same per week, for the last WEEKS weeks, oldest first. */
  weeklyCents: number[];
  /** Visitors to the page in the last 30 days. */
  visitors: number;
  projectUrl: string | null;
  projectName: string | null;
  /** Where the account came from; null if it was made before this was recorded. */
  signupSource: string | null;
  /** Payment methods that can take a payment now. */
  methods: ("stripe" | "paypal" | "usdc")[];
  /** An automatic email to them failed. */
  emailFailed: boolean;
  readmeCheck: CreatorReadmeSummary | null;
};

/** Creator pages whose stored Terms acceptance is missing or for another TERMS_VERSION (dev accounts left out). */
export async function creatorsWithoutConsent(version: string): Promise<number> {
  const rs = await query(
    `SELECT COUNT(*)::int AS n FROM users
     WHERE username IS NOT NULL AND auth_id LIKE 'github:%'
       AND (terms_version IS DISTINCT FROM ? OR terms_accepted_at IS NULL OR age_confirmed_at IS NULL)`,
    [version],
  );
  return num(rs.rows[0]?.n) ?? 0;
}

/** What the list can be narrowed to: creators missing a step between signing up and a page people find, and what needs a look. */
const MISSING = {
  page: "u.username IS NULL",
  project: "u.username IS NOT NULL AND NULLIF(u.project_url, '') IS NULL",
  // The same rule as the setup reminder's (creator-emails.ts): while USDC is paused, an address alone takes no payments.
  payment: `u.username IS NOT NULL AND NULLIF(u.stripe_key_enc, '') IS NULL AND NULLIF(u.paypal_email, '') IS NULL${USDC_PAUSED ? "" : " AND NULLIF(u.usdc_address, '') IS NULL"}`,
  // What the list calls "README: Not found": checked, and the badge isn't there. Unchecked and failed don't count.
  readme: "u.username IS NOT NULL AND r.status = 'not_integrated'",
  email: "EXISTS (SELECT 1 FROM creator_email_deliveries f WHERE f.user_id = u.id AND f.status = 'failed')",
  webhook: "EXISTS (SELECT 1 FROM webhook_endpoints w WHERE w.creator_id = u.id AND NOT w.enabled)",
  hidden: "u.hidden_at IS NOT NULL",
};
export type MissingStep = keyof typeof MISSING;
export const MISSING_STEPS = Object.keys(MISSING) as MissingStep[];

const SORT = {
  newest: "u.created_at DESC, u.id DESC",
  oldest: "u.created_at ASC, u.id ASC",
  received: "received DESC, u.created_at DESC, u.id DESC",
  visitors: "visitors DESC, u.created_at DESC, u.id DESC",
  support: "last_paid_at DESC NULLS LAST, u.created_at DESC, u.id DESC",
  copies: "COALESCE(b.copies, 0) DESC, u.created_at DESC, u.id DESC",
};
export type RegistrationSort = keyof typeof SORT;

export type RegistrationFilters = { q: string; missing: MissingStep | ""; sort: RegistrationSort };
export const ALL_REGISTRATIONS: RegistrationFilters = { q: "", missing: "", sort: "newest" };
export const REGISTRATION_QUERY_MAX = 60;

/** Query-string values to filters; anything unknown is dropped. A pasted link, "@ada" and "/ada" all mean "ada". */
export function registrationFilters(params: Record<string, string | string[] | undefined>): RegistrationFilters {
  const typed = Array.from(oneLine(first(params.q) ?? "", 1000)).slice(0, REGISTRATION_QUERY_MAX).join("");
  const link = /^(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/([^/?#\s]+)/i.exec(typed);
  const missing = first(params.missing) ?? "";
  const sort = first(params.sort) ?? "";
  return {
    q: (link ? link[1] : typed.replace(/^[@/]+/, "")).trim(),
    missing: Object.hasOwn(MISSING, missing) ? (missing as MissingStep) : "",
    sort: Object.hasOwn(SORT, sort) ? (sort as RegistrationSort) : "newest",
  };
}

/**
 * The totals, and one page of registrations. Internal data access; callers must check admin access before requesting
 * private user data. The search doesn't look at emails: it is part of the page's address, and so ends up in the
 * browser's history and the host's request logs.
 */
export async function registrationOverview(requestedPage = 1, filters: RegistrationFilters = ALL_REGISTRATIONS, size = REGISTRATIONS_PAGE_SIZE) {
  const summary = await query(`
    SELECT COUNT(*) AS registrations,${MISSING_STEPS.map((step) => `
      COUNT(*) FILTER (WHERE ${MISSING[step]}) AS missing_${step},`).join("")}
      COUNT(*) FILTER (WHERE u.username IS NOT NULL) AS creator_pages,
      COUNT(*) FILTER (WHERE b.copies > 0) AS badge_creators,
      COALESCE(SUM(b.copies), 0) AS badge_copies
    FROM users u
    LEFT JOIN (
      SELECT user_id, SUM(copy_count) AS copies FROM badge_copy_stats GROUP BY user_id
    ) b ON b.user_id = u.id
    LEFT JOIN creator_readme_checks r ON r.user_id = u.id
    WHERE u.auth_id LIKE 'github:%'`);
  const row = summary.rows[0];
  const stats = {
    registrations: num(row?.registrations) ?? 0,
    creatorPages: num(row?.creator_pages) ?? 0,
    badgeCreators: num(row?.badge_creators) ?? 0,
    badgeCopies: num(row?.badge_copies) ?? 0,
  };
  const missing = Object.fromEntries(MISSING_STEPS.map((step) => [step, num(row?.[`missing_${step}`]) ?? 0])) as Record<MissingStep, number>;

  const where = ["u.auth_id LIKE 'github:%'"];
  const args: string[] = [];
  if (filters.missing) where.push(MISSING[filters.missing]);
  if (filters.q) {
    where.push("(u.display_name ILIKE ? OR u.login ILIKE ? OR u.username ILIKE ?)");
    const like = `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`;
    args.push(like, like, like);
  }
  // A page size of its own is for the export, which goes through every page.
  const total = where.length === 1 ? stats.registrations : num((await query(
    `SELECT COUNT(*) AS n FROM users u LEFT JOIN creator_readme_checks r ON r.user_id = u.id WHERE ${where.join(" AND ")}`,
    args,
  )).rows[0]?.n) ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const registrations = await selectRegistrations(
    `WHERE ${where.join(" AND ")} ORDER BY ${SORT[filters.sort]} LIMIT ? OFFSET ?`,
    [...args, size, (page - 1) * size],
  );
  return { stats, missing, registrations, total, page, pages };
}

/** One GitHub account as the list shows it. */
export async function getRegistration(userId: string): Promise<Registration | null> {
  if (hasNul(userId)) return null;
  return (await selectRegistrations("WHERE u.auth_id LIKE 'github:%' AND u.id = ?", [userId]))[0] ?? null;
}

/** Several of them, newest first. Ids that aren't GitHub accounts are left out. */
export async function getRegistrations(userIds: string[]): Promise<Registration[]> {
  const ids = userIds.filter((id) => !hasNul(id));
  if (!ids.length) return [];
  return selectRegistrations(`WHERE u.auth_id LIKE 'github:%' AND u.id IN (${ids.map(() => "?").join(", ")}) ORDER BY ${SORT.newest}`, ids);
}

/** UTF-8 with a byte order mark and CRLF line ends, like the payment export. No emails. */
export function creatorsCsv(rows: Registration[]): string {
  const day = (ms: number | null) => (ms === null ? "" : new Date(ms).toISOString().slice(0, 10));
  const lines = rows.map((row) => [
    csvField(row.displayName, { untrusted: true }), csvField(row.login ?? "", { untrusted: true }), row.username ?? "",
    csvField(row.projectUrl ?? "", { untrusted: true }), row.methods.join(" "), row.hiddenAt === null ? "no" : "yes", row.missing ?? "",
    (row.receivedCents / 100).toFixed(2), day(row.lastPaidAt), String(row.visitors), day(row.createdAt),
    csvField(row.signupSource ?? "", { untrusted: true }),
  ].join(","));
  return `\uFEFF${["name,github,page,project,payment_methods,hidden,missing_step,received_usd,last_support_utc,visitors_30_days,joined_utc,signup_source", ...lines].join("\r\n")}\r\n`;
}

/** Confirmed live support of these creators per week, the last WEEKS weeks up to now. */
async function weeklySupport(ids: string[], now: number): Promise<Map<string, number[]>> {
  const weeks = new Map<string, number[]>();
  if (!ids.length) return weeks;
  const week = 7 * DAY_MS;
  const rs = await query(
    `SELECT creator_id, (?::bigint - COALESCE(paid_at, created_at)) / ${week} AS ago, SUM(amount_cents) AS cents FROM donations
     WHERE status = 'paid' AND stripe_mode = 'live' AND COALESCE(paid_at, created_at) > ? AND COALESCE(paid_at, created_at) <= ? AND creator_id IN (${ids.map(() => "?").join(", ")})
     GROUP BY 1, 2`,
    [now, now - WEEKS * week, now, ...ids],
  );
  for (const row of rs.rows) {
    const id = String(row.creator_id);
    if (!weeks.has(id)) weeks.set(id, Array(WEEKS).fill(0));
    weeks.get(id)![WEEKS - 1 - (num(row.ago) ?? 0)] = num(row.cents) ?? 0;
  }
  return weeks;
}

/** `tail` is what follows the joins: u is the user, b their badge copies and r their README check. */
async function selectRegistrations(tail: string, args: (string | number)[]): Promise<Registration[]> {
  const now = Date.now();
  const result = await query(
    `SELECT u.id, u.login, u.username, u.display_name, u.avatar_url, u.email, u.created_at, u.signup_source,
       COALESCE(b.copies, 0) AS badge_copies,
       COALESCE(b.button_copies, 0) AS button_copies,
       COALESCE(b.compact_copies, 0) AS compact_copies,
       COALESCE(b.wall_copies, 0) AS wall_copies,
       b.last_copied_at, e.status AS welcome_status, u.setup_done_at, u.hidden_at,
       CASE WHEN ${MISSING.page} THEN 'page' WHEN ${MISSING.project} THEN 'project' WHEN ${MISSING.payment} THEN 'payment' END AS missing,
       (SELECT COALESCE(SUM(d.amount_cents), 0) FROM donations d
          WHERE d.creator_id = u.id AND d.status = 'paid' AND d.stripe_mode = 'live') AS received,
       (SELECT MAX(COALESCE(d.paid_at, d.created_at)) FROM donations d
          WHERE d.creator_id = u.id AND d.status = 'paid' AND d.stripe_mode = 'live') AS last_paid_at,
       (SELECT COALESCE(SUM(v.visitors), 0) FROM page_visits v WHERE v.creator_id = u.id AND v.day >= ?) AS visitors,
       u.project_url, u.project_name, ${MISSING.email} AS email_failed,
       (NULLIF(u.stripe_key_enc, '') IS NOT NULL AND u.stripe_mode = 'live') AS has_stripe,
       NULLIF(u.paypal_email, '') IS NOT NULL AS has_paypal, NULLIF(u.usdc_address, '') IS NOT NULL AS has_usdc,
       r.status AS readme_status, r.phase AS readme_phase, r.due_at AS readme_due_at,
       r.completed_at AS readme_completed_at, r.matched_repo
     FROM users u
     LEFT JOIN (
       SELECT user_id, SUM(copy_count) AS copies,
         SUM(copy_count) FILTER (WHERE style = 'button') AS button_copies,
         SUM(copy_count) FILTER (WHERE style = 'compact') AS compact_copies,
         SUM(copy_count) FILTER (WHERE style = 'wall') AS wall_copies,
         MAX(last_copied_at) AS last_copied_at
       FROM badge_copy_stats GROUP BY user_id
     ) b ON b.user_id = u.id
     LEFT JOIN creator_email_deliveries e ON e.user_id = u.id AND e.template = 'creator-welcome-v2'
     LEFT JOIN creator_readme_checks r ON r.user_id = u.id
     ${tail}`,
    [Math.floor(now / DAY_MS) * DAY_MS - 29 * DAY_MS, ...args],
  );
  const weeks = await weeklySupport(result.rows.map((r) => String(r.id)), now);
  return result.rows.map((r) => ({
    id: String(r.id), login: str(r.login), username: str(r.username), displayName: String(r.display_name),
    avatarUrl: str(r.avatar_url), email: str(r.email), createdAt: num(r.created_at) ?? 0,
    badgeCopies: num(r.badge_copies) ?? 0, buttonCopies: num(r.button_copies) ?? 0,
    compactCopies: num(r.compact_copies) ?? 0, wallCopies: num(r.wall_copies) ?? 0, lastCopiedAt: num(r.last_copied_at),
    welcomeStatus: str(r.welcome_status),
    setupDoneAt: num(r.setup_done_at),
    hiddenAt: num(r.hidden_at),
    missing: str(r.missing) as Registration["missing"],
    receivedCents: num(r.received) ?? 0,
    lastPaidAt: num(r.last_paid_at),
    weeklyCents: weeks.get(String(r.id)) ?? Array(WEEKS).fill(0),
    visitors: num(r.visitors) ?? 0,
    projectUrl: str(r.project_url) || null,
    projectName: str(r.project_name) || null,
    signupSource: str(r.signup_source),
    methods: [r.has_stripe && "stripe", r.has_paypal && "paypal", !USDC_PAUSED && r.has_usdc && "usdc"].filter(Boolean) as Registration["methods"],
    emailFailed: Boolean(r.email_failed),
    readmeCheck: r.readme_status ? { status: r.readme_status as CreatorReadmeSummary["status"], phase: r.readme_phase as CreatorReadmeSummary["phase"],
      dueAt: num(r.readme_due_at) ?? 0, completedAt: num(r.readme_completed_at), matchedRepo: str(r.matched_repo) } : null,
  }));
}
