// Reports about a creator's page: anyone can send one from the page, only the site's admins read them (/admin/reports).
// Nothing happens to a page by itself, however many reports it gets: an admin decides.

import { appUrl } from "./config";
import { newId, sign } from "./crypto";
import { num, query, str } from "./db";
import { recordOpsEvent } from "./ops";
import { clientIp } from "./page-visits";
import { REPORT_REASONS, type ReportReason } from "./report-reasons";

const HOUR_MS = 3_600_000;
/** Reports one address can send in a clock hour, over all pages. */
export const REPORTS_PER_HOUR = 5;
/** What the reporter typed is deleted this long after the report was closed. The reason and the decision stay. */
export const REPORT_TEXT_KEEP_MS = 90 * 86_400_000;
export const REPORTS_PAGE_SIZE = 20;
export const REPORT_NOTE_MAX = 500;

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportDecision = Exclude<ReportStatus, "open">;

export type Report = {
  id: string;
  reason: string;
  details: string;
  reporterEmail: string | null;
  status: ReportStatus;
  createdAt: number;
  closedAt: number | null;
  closedBy: string | null;
  note: string;
  creator: { id: string; username: string | null; name: string; avatarUrl: string | null };
  /** Open reports about the same creator, this one included when it is open. */
  openAboutCreator: number;
};

/**
 * Counts a report about to be saved and says whether it may. It shares the table and the rules of the checkout limit
 * (checkout-limit.ts): only a keyed hash that changes every hour, pruned daily, and no limit without an address.
 */
export async function takeReport(headers: Headers, now = Date.now()): Promise<boolean> {
  const ip = clientIp(headers);
  if (!ip) return true;
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const rs = await query(
    `INSERT INTO checkout_limits (key, hour, count) VALUES (?, ?, 1)
     ON CONFLICT (key) DO UPDATE SET count = checkout_limits.count + 1
     RETURNING count`,
    [sign(`report-limit:${hour}:${ip}`), hour],
  );
  return (num(rs.rows[0]?.count) ?? 0) <= REPORTS_PER_HOUR;
}

/** Saves a report and tells the operator by email (at most one an hour, like every alert), without the reporter's words. */
export async function createReport(
  creator: { id: string; username: string },
  report: { reason: ReportReason; details: string; email: string | null },
  now = Date.now(),
): Promise<void> {
  await query("INSERT INTO profile_reports (id, user_id, reason, details, reporter_email, created_at) VALUES (?, ?, ?, ?, ?, ?)", [
    newId(),
    creator.id,
    report.reason,
    report.details,
    report.email,
    now,
  ]);
  await recordOpsEvent("[report] A page was reported", [
    `/${creator.username}: ${REPORT_REASONS[report.reason]}. Read it at ${appUrl()}/admin/reports`,
  ], now);
}

/** How many reports wait for a decision. */
export async function openReportCount(): Promise<number> {
  const rs = await query("SELECT COUNT(*)::int AS n FROM profile_reports WHERE status = 'open'");
  return num(rs.rows[0]?.n) ?? 0;
}

/** Whom an open report is about and why, or null when it is gone or closed. */
export async function openReport(id: string): Promise<{ userId: string; reason: string } | null> {
  const row = (await query("SELECT user_id, reason FROM profile_reports WHERE id = ? AND status = 'open'", [id])).rows[0];
  return row ? { userId: String(row.user_id), reason: String(row.reason) } : null;
}

/** How many reports there are of each status and reason. A status or reason without any is 0, never missing. */
export async function reportCounts(): Promise<Record<ReportStatus, Record<ReportReason, number> & { all: number }>> {
  const rs = await query("SELECT status, reason, COUNT(*)::int AS n FROM profile_reports GROUP BY status, reason");
  const reasons = Object.keys(REPORT_REASONS) as ReportReason[];
  const of = (status: ReportStatus) => {
    const rows = rs.rows.filter((r) => r.status === status).map((r) => ({ reason: String(r.reason), n: num(r.n) ?? 0 }));
    const counts = Object.fromEntries(reasons.map((reason) => [reason, rows.find((r) => r.reason === reason)?.n ?? 0]));
    return { ...(counts as Record<ReportReason, number>), all: rows.reduce((sum, r) => sum + r.n, 0) };
  };
  return { open: of("open"), resolved: of("resolved"), dismissed: of("dismissed") };
}

/**
 * One page of the reports with this status, and with this reason when one is given: open ones by when they were sent,
 * closed ones by when they were closed.
 */
export async function listReports(status: ReportStatus, requested = 1, reason: ReportReason | null = null): Promise<{ reports: Report[]; total: number; page: number; pages: number }> {
  const where = `r.status = ?${reason ? " AND r.reason = ?" : ""}`;
  const args = reason ? [status, reason] : [status];
  const count = await query(`SELECT COUNT(*)::int AS n FROM profile_reports r WHERE ${where}`, args);
  const total = num(count.rows[0]?.n) ?? 0;
  const pages = Math.max(1, Math.ceil(total / REPORTS_PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requested) ? requested : 1));
  const rs = await query(
    `SELECT r.*, u.username, u.display_name, u.login, u.avatar_url, a.login AS closed_by_login,
       (SELECT COUNT(*)::int FROM profile_reports o WHERE o.user_id = r.user_id AND o.status = 'open') AS open_about
     FROM profile_reports r JOIN users u ON u.id = r.user_id LEFT JOIN users a ON a.id = r.closed_by
     WHERE ${where} ORDER BY COALESCE(r.closed_at, r.created_at) DESC, r.id LIMIT ? OFFSET ?`,
    [...args, REPORTS_PAGE_SIZE, (page - 1) * REPORTS_PAGE_SIZE],
  );
  const reports = rs.rows.map((r): Report => ({
    id: String(r.id),
    reason: String(r.reason),
    details: String(r.details),
    reporterEmail: str(r.reporter_email),
    status,
    createdAt: num(r.created_at) ?? 0,
    closedAt: num(r.closed_at),
    closedBy: str(r.closed_by_login),
    note: String(r.note),
    creator: {
      id: String(r.user_id),
      username: str(r.username),
      name: str(r.display_name) || str(r.login) || str(r.username) || "Creator",
      avatarUrl: str(r.avatar_url),
    },
    openAboutCreator: num(r.open_about) ?? 0,
  }));
  return { reports, total, page, pages };
}

/** Records an admin's decision. False if the report is gone or another admin closed it first. */
export async function closeReport(id: string, decision: ReportDecision, note: string, adminId: string, now = Date.now()): Promise<boolean> {
  const rs = await query(
    "UPDATE profile_reports SET status = ?, note = ?, closed_by = ?, closed_at = ? WHERE id = ? AND status = 'open' RETURNING id",
    [decision, note, adminId, now, id],
  );
  return rs.rows.length > 0;
}

/** Deletes what reporters typed about reports closed long ago. Run by the daily cron. */
export async function pruneReportTexts(now = Date.now()): Promise<void> {
  await query(
    `UPDATE profile_reports SET details = '', reporter_email = NULL
     WHERE closed_at < ? AND (details <> '' OR reporter_email IS NOT NULL)`,
    [now - REPORT_TEXT_KEEP_MS],
  );
}
