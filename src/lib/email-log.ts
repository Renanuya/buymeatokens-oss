// Every email the site sent to creators, for the admin's list. Internal data access: every caller checks isAdmin first.
// The emails live in two places: one row per creator and template (creator-emails.ts), and one row per payment for the
// "you got support" ones (support-emails.ts), where payments claimed together were one email.

import { creatorQuery } from "./admin-panel";
import { num, query, str } from "./db";
import { first } from "./format";

export const EMAIL_KINDS = { welcome: "Welcome", reminder: "Reminder", support: "You got support", notice: "Notice", test: "Test" } as const;
export type EmailKind = keyof typeof EMAIL_KINDS;

const STATES = {
  all: "TRUE",
  sent: "status = 'sent'",
  failed: "status = 'failed'",
  /** The provider never answered, or the send is still running. These are never sent again. */
  unsure: "status IN ('unknown', 'sending')",
};
export type EmailState = keyof typeof STATES;
export const EMAIL_STATES = Object.keys(STATES) as EmailState[];
export const EMAILS_PAGE_SIZE = 25;

export type EmailFilters = { creator: string; state: EmailState; kind: EmailKind | "" };

/** Query-string values to filters; anything unknown is dropped. */
export function emailFilters(params: Record<string, string | string[] | undefined>): EmailFilters {
  const state = first(params.state) ?? "";
  const kind = first(params.kind) ?? "";
  return {
    creator: creatorQuery(params.creator),
    state: Object.hasOwn(STATES, state) ? (state as EmailState) : "all",
    kind: Object.hasOwn(EMAIL_KINDS, kind) ? (kind as EmailKind) : "",
  };
}

export type SentEmail = {
  /** Unique in the list. */
  key: string;
  kind: EmailKind;
  /** Which reminder, when it is one. */
  reminder: "payment" | "badge" | null;
  /** How many payments a support email announced. */
  payments: number;
  state: Exclude<EmailState, "all">;
  attempts: number;
  at: number;
  creator: { id: string; name: string; avatarUrl: string | null };
};

const LOG = `(
  SELECT d.user_id, d.template AS ref,
    CASE WHEN d.template LIKE '%-test-%' THEN 'test' WHEN d.template LIKE 'creator-welcome-%' THEN 'welcome'
      WHEN d.template LIKE 'creator-followup-%' THEN 'reminder' ELSE 'notice' END AS kind,
    f.reminder_kind, 0 AS payments, d.status, d.attempt_count, d.attempted_at
  FROM creator_email_deliveries d LEFT JOIN creator_email_flows f ON f.user_id = d.user_id
  UNION ALL
  SELECT creator_id, 'support-' || status, 'support', NULL, COUNT(*)::int, status, MAX(attempt_count), attempted_at
  FROM support_notifications WHERE status <> 'skipped' GROUP BY creator_id, status, attempted_at
)`;

/**
 * One page of the emails, newest first, with how many there are per state. Test sends went to the operator's own inbox,
 * so they are only listed when asked for.
 */
export async function listEmails(filters: EmailFilters, requested = 1, size = EMAILS_PAGE_SIZE) {
  const where = [filters.kind ? "e.kind = ?" : "e.kind <> 'test'"];
  const args: string[] = filters.kind ? [filters.kind] : [];
  if (filters.creator) {
    where.push("(u.username = ? OR lower(u.login) = ?)");
    args.push(filters.creator, filters.creator);
  }
  const from = `FROM ${LOG} e JOIN users u ON u.id = e.user_id WHERE ${where.join(" AND ")}`;
  const sums = (await query(`SELECT ${EMAIL_STATES.map((s) => `COUNT(*) FILTER (WHERE ${STATES[s]}) AS n_${s}`).join(", ")} ${from}`, args)).rows[0];
  const counts = Object.fromEntries(EMAIL_STATES.map((s) => [s, num(sums?.[`n_${s}`]) ?? 0])) as Record<EmailState, number>;
  const pages = Math.max(1, Math.ceil(counts[filters.state] / size));
  const page = Number.isSafeInteger(requested) ? Math.min(pages, Math.max(1, requested)) : 1;
  const rs = await query(
    `SELECT e.*, u.display_name, u.username, u.login, u.avatar_url ${from} AND ${STATES[filters.state]}
     ORDER BY e.attempted_at DESC, e.user_id, e.ref LIMIT ?::int OFFSET ?::int`,
    [...args, size, (page - 1) * size],
  );
  const emails = rs.rows.map((r): SentEmail => ({
    key: `${r.user_id} ${r.ref} ${r.attempted_at}`,
    kind: String(r.kind) as EmailKind,
    reminder: r.kind === "reminder" && (r.reminder_kind === "payment" || r.reminder_kind === "badge") ? r.reminder_kind : null,
    payments: num(r.payments) ?? 0,
    state: r.status === "sent" || r.status === "failed" ? r.status : "unsure",
    attempts: num(r.attempt_count) ?? 1,
    at: num(r.attempted_at) ?? 0,
    creator: {
      id: String(r.user_id),
      name: str(r.display_name) || str(r.username) || str(r.login) || "Creator",
      avatarUrl: str(r.avatar_url),
    },
  }));
  return { emails, counts, page, pages };
}
