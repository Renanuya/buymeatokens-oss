import { num, query } from "./db";
import { checkReadme, recentReadmeRepositories } from "./readme-github";
import { claimReadmeScan, deferReadmeScan, integrationRepo, releaseReadmeScan, saveReadmeCheck, trackRepositories } from "./readme-integration";

export const CREATOR_README_DELAY = 60 * 60 * 1000;
export const RECENT_REPOSITORY_WINDOW = 2 * CREATOR_README_DELAY;
const RETRY_DELAY = 5 * 60 * 1000;
/** A README that still can't be read this long after the first try (deleted, made private) waits for the weekly check. */
const GIVE_UP_AFTER = 60 * 60 * 1000;
export const RECHECK_INTERVAL = 7 * 24 * 60 * 60 * 1000;
/**
 * At most one weekly check in this time, and none while a signup check used it. A re-check is two GitHub requests, so
 * they stay near 12 an hour: without a GITHUB_TOKEN the whole site shares 60 (#173).
 */
export const RECHECK_GAP = 10 * 60 * 1000;

/** Reconciled every minute, so a failed signup request cannot lose the scheduled check. */
export async function enrollCreatorReadmeChecks(): Promise<void> {
  await query(`INSERT INTO creator_readme_checks (user_id, due_at)
    SELECT id, setup_done_at + ? FROM users
    WHERE auth_id LIKE 'github:%' AND username IS NOT NULL AND NULLIF(login, '') IS NOT NULL AND setup_done_at IS NOT NULL
    ON CONFLICT (user_id) DO NOTHING`, [CREATOR_README_DELAY]);
}

/**
 * Opens the longest-waiting finished check without a badge again, a week later. It reads the saved project only; the
 * list of recent repositories belongs to signup, unless that list was never read.
 */
async function reopenWeeklyCheck(): Promise<void> {
  const now = Date.now();
  await query(`UPDATE creator_readme_checks SET phase = 'selected', selected_repo = NULL, window_end_at = NULL, repositories = '[]',
      next_page = CASE WHEN status = 'check_failed' THEN 1 ELSE 0 END, status = 'pending', checked_count = 0,
      completed_at = NULL, retry_at = 0, due_at = ?, attempted_at = ?
    WHERE completed_at <= ? AND user_id = (SELECT user_id FROM creator_readme_checks
        WHERE status IN ('not_integrated', 'check_failed') AND completed_at <= ? ORDER BY completed_at, user_id LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM creator_readme_checks WHERE attempted_at > ?)
      AND NOT EXISTS (SELECT 1 FROM readme_scan_control WHERE lease_until > ? OR retry_at > ?)`,
  [now, now, now - RECHECK_INTERVAL, now - RECHECK_INTERVAL, now - RECHECK_GAP, now, now]);
}

/** Every progress write is fenced by the same lease as the repository result. */
async function saveProgress(userId: string, lease: string, sets: string, args: (string | number | null)[]) {
  const saved = await query(`UPDATE creator_readme_checks SET ${sets}, attempted_at = ? WHERE user_id = ?
    AND EXISTS (SELECT 1 FROM readme_scan_control WHERE id = 1 AND lease = ? AND lease_until > ?)`,
  [...args, Date.now(), userId, lease, Date.now()]);
  return Boolean(saved.rowsAffected);
}

/** GitHub couldn't be read: try again in five minutes, or after its cooldown. Too long in a row and the week's try is over. */
async function saveFailure(userId: string, lease: string, retryAt: number, throttled: boolean, windowEnd: number) {
  const giveUp = !throttled && Date.now() - windowEnd >= GIVE_UP_AFTER;
  await saveProgress(userId, lease, "status = 'check_failed', retry_at = ?, completed_at = ?", [retryAt, giveUp ? Date.now() : null]);
}

/**
 * One pass per creator: saved project first, then owned public repos updated in the preceding two hours. While no badge
 * was found, a weekly pass follows.
 * A persistent queue and page cursor resume large accounts and failures without depending on browser visits.
 */
export async function processCreatorReadmeChecks(deadline = Date.now() + 8000) {
  await enrollCreatorReadmeChecks();
  const result = { checked: 0, completed: 0, deferred: false };
  if (Date.now() >= deadline) return result;
  const due = () => query("SELECT user_id FROM creator_readme_checks WHERE completed_at IS NULL AND due_at <= ? AND retry_at <= ? LIMIT 1", [Date.now(), Date.now()]);
  if (!(await due()).rows.length) {
    // Signup checks go first; a weekly one only starts when none is waiting.
    await reopenWeeklyCheck();
    if (!(await due()).rows.length) return result;
  }
  const lease = await claimReadmeScan();
  if (!lease) return { ...result, deferred: true };
  try {
    // A step is one README (two bounded requests), one repo-list page, or a persisted phase transition.
    for (let step = 0; step < 5 && Date.now() < deadline; step++) {
      const pending = await query(`SELECT c.*, u.username, u.login, u.project_url FROM creator_readme_checks c
        JOIN users u ON u.id = c.user_id WHERE c.completed_at IS NULL AND c.due_at <= ? AND c.retry_at <= ?
        ORDER BY COALESCE(c.attempted_at, c.due_at), c.due_at, c.user_id LIMIT 1`, [Date.now(), Date.now()]);
      const row = pending.rows[0];
      if (!row) break;
      const userId = String(row.user_id);
      const selected = row.window_end_at === null ? integrationRepo(String(row.project_url ?? "")) : row.selected_repo as string | null;
      const windowEnd = num(row.window_end_at) ?? Date.now();
      if (row.window_end_at === null && !await saveProgress(userId, lease, "window_end_at = ?, selected_repo = ?", [windowEnd, selected])) break;
      const queue: string[] = JSON.parse(String(row.repositories));
      const repo = row.phase === "selected" ? selected : queue[0];
      if (repo) {
        await trackRepositories([repo]);
        const check = await checkReadme(repo, deadline);
        if (!await saveReadmeCheck(repo, check, lease)) { result.deferred = true; break; }
        result.checked++;
        if (check.retryAt || (check.usernames === null && !check.missing)) {
          const retryAt = Math.max(Date.now() + RETRY_DELAY, check.retryAt);
          await saveFailure(userId, lease, retryAt, check.retryAt > 0, windowEnd);
          if (check.retryAt) { await deferReadmeScan(lease, retryAt); result.deferred = true; break; }
          continue;
        }
        if (check.usernames?.includes(String(row.username).toLowerCase())) {
          if (await saveProgress(userId, lease, "status = 'integrated', matched_repo = ?, checked_count = checked_count + 1, completed_at = ?", [repo, Date.now()])) result.completed++;
          continue;
        }
        if (!await saveProgress(userId, lease, "status = 'pending', phase = 'recent', repositories = ?, checked_count = checked_count + 1", [JSON.stringify(row.phase === "selected" ? [] : queue.slice(1))])) break;
      } else if (row.phase === "selected") {
        if (!await saveProgress(userId, lease, "phase = 'recent'", [])) break;
      } else if (Number(row.next_page) > 0) {
        const page = await recentReadmeRepositories(String(row.login), windowEnd - RECENT_REPOSITORY_WINDOW, windowEnd, Number(row.next_page), deadline);
        if (page.repos === null) {
          const retryAt = Math.max(Date.now() + RETRY_DELAY, page.retryAt);
          await saveFailure(userId, lease, retryAt, page.retryAt > 0, windowEnd);
          if (page.retryAt) { await deferReadmeScan(lease, retryAt); result.deferred = true; break; }
          continue;
        }
        if (!await saveProgress(userId, lease, "status = 'pending', repositories = ?, next_page = ?", [JSON.stringify(page.repos.filter((r) => r !== selected)), page.nextPage])) break;
      } else {
        if (await saveProgress(userId, lease, "status = 'not_integrated', completed_at = ?", [Date.now()])) result.completed++;
      }
    }
    return result;
  } finally {
    await releaseReadmeScan(lease);
  }
}
