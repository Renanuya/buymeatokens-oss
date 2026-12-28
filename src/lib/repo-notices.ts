import { appUrl } from "./config";
import { deliverOnce, noteFromRenan, type CreatorEmailResult } from "./creator-emails";
import { query, str, type Row } from "./db";
import { emailConfigured, liveEmailEnabled } from "./email";
import { oneLine, shortName } from "./format";
import { isPublicOrgMember, repoOwner } from "./github";
import { githubRepo } from "./profile";
import type { User } from "./users";

// A creator may link a repository that isn't in their own GitHub account. Nothing is blocked; both sides are told, on
// their dashboard and by email: the creator, and the repository's owner if they have an account here. An owner without
// one is never emailed; the row waits, and they are told once they sign up. An organization has no account to tell.
//
// People are matched by GitHub id, never by name: a name can be given up and taken by someone else.

const LOOKUP_RETRY = 10 * 60 * 1000;
/** After this long GitHub isn't asked again, and a creator is no longer emailed about a project they added. */
const MAX_AGE = 7 * 86_400_000;
/** A project picked by mistake can be changed before anyone is emailed. */
export const EMAIL_DELAY = 5 * 60 * 1000;
const EMAIL_RETRY = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;
/** Notices about their repositories an owner sees at once; a dismissed one makes room for the next. */
const OWNER_SHOWN = 3;

const creatorTemplate = (repo: string) => `repo-added-v1:${repo}`;
/** One slot per creator, not per repository, so nobody can fill an owner's inbox by adding one repository after another. */
const ownerTemplate = (creatorId: string) => `repo-owner-v1:${creatorId}`;

type Adder = Pick<User, "id" | "authId" | "login" | "projectUrl">;

/**
 * Called when a creator saves their project; `user` is as it was before the save. Returns whether there is a new owner to
 * look up. A project that was already there stays as it was, so saving other details never starts a notice.
 */
export async function recordProject(user: Adder, projectUrl: string | null, now = Date.now()): Promise<boolean> {
  const repo = githubRepo(projectUrl)?.toLowerCase() ?? null;
  if (!user.authId.startsWith("github:") || repo === (githubRepo(user.projectUrl)?.toLowerCase() ?? null)) return false;
  await query("UPDATE repo_notices SET removed_at = ? WHERE creator_id = ? AND removed_at IS NULL AND repo <> ?", [now, user.id, repo ?? ""]);
  if (!repo || repo.split("/")[0] === user.login?.toLowerCase()) return false;
  await query(
    `INSERT INTO repo_notices (creator_id, repo, added_at) VALUES (?, ?, ?)
     ON CONFLICT (creator_id, repo) DO UPDATE SET added_at = excluded.added_at, removed_at = NULL
     WHERE repo_notices.removed_at IS NOT NULL`,
    [user.id, repo, now],
  );
  return true;
}

/** Asks GitHub who owns the repositories that were added. What GitHub doesn't answer is asked again later. */
export async function checkRepoOwners({ creatorId, limit = 5, deadline = Infinity }: { creatorId?: string; limit?: number; deadline?: number } = {}): Promise<number> {
  const now = Date.now();
  const pending = await query(
    `SELECT n.creator_id, n.repo, u.auth_id, u.login FROM repo_notices n JOIN users u ON u.id = n.creator_id
     WHERE n.owner_kind IS NULL AND n.removed_at IS NULL AND n.added_at > ? AND (n.checked_at IS NULL OR n.checked_at <= ?)
       ${creatorId ? "AND n.creator_id = ?" : ""}
     ORDER BY n.checked_at ASC NULLS FIRST, n.added_at ASC LIMIT ?`,
    [now - MAX_AGE, now - LOOKUP_RETRY, ...(creatorId ? [creatorId] : []), limit],
  );
  let checked = 0;
  for (const row of pending.rows) {
    if (Date.now() >= deadline) break;
    const key = [String(row.creator_id), String(row.repo)];
    await query("UPDATE repo_notices SET checked_at = ? WHERE creator_id = ? AND repo = ?", [Date.now(), ...key]);
    const owner = await repoOwner(String(row.repo));
    if (!owner) continue;
    let kind = owner.organization ? "organization" : "person";
    if (`github:${owner.id}` === row.auth_id) kind = "self";
    else if (owner.organization) {
      const member = await isPublicOrgMember(owner.login, str(row.login) ?? "");
      if (member === null) continue;
      if (member) kind = "self";
    }
    await query(
      "UPDATE repo_notices SET full_name = ?, owner_login = ?, owner_github_id = ?, owner_kind = ? WHERE creator_id = ? AND repo = ?",
      [owner.fullName, owner.login, owner.id, kind, ...key],
    );
    checked++;
  }
  return checked;
}

/** A notice on the dashboard. `creatorId` and `repo` name it when it is dismissed. */
export type RepoNotice = { creatorId: string; repo: string; fullName: string } & (
  | { side: "creator"; owner: string; organization: boolean }
  | { side: "owner"; creator: string; username: string }
);

const githubId = (user: Pick<User, "authId">) => (user.authId.startsWith("github:") ? user.authId.slice("github:".length) : null);

/** What this creator should know: about their own project, then about theirs on other people's pages, newest first. */
export async function listRepoNotices(user: Pick<User, "id" | "authId">): Promise<RepoNotice[]> {
  const ownerId = githubId(user);
  if (!ownerId) return [];
  const [added, owned] = await Promise.all([
    query(
      `SELECT * FROM repo_notices WHERE creator_id = ? AND owner_kind IN ('person', 'organization')
         AND removed_at IS NULL AND creator_dismissed_at IS NULL ORDER BY added_at DESC LIMIT 1`,
      [user.id],
    ),
    query(
      `SELECT n.*, c.username, c.login FROM repo_notices n JOIN users c ON c.id = n.creator_id
       WHERE n.owner_github_id = ? AND n.owner_kind = 'person' AND n.removed_at IS NULL AND n.owner_dismissed_at IS NULL
         AND c.username IS NOT NULL AND c.hidden_at IS NULL
       ORDER BY n.added_at DESC LIMIT ?`,
      [ownerId, OWNER_SHOWN],
    ),
  ]);
  const base = (r: Row) => ({ creatorId: String(r.creator_id), repo: String(r.repo), fullName: str(r.full_name) ?? String(r.repo) });
  return [
    ...added.rows.map((r): RepoNotice => ({ ...base(r), side: "creator", owner: String(r.owner_login), organization: r.owner_kind === "organization" })),
    ...owned.rows.map((r): RepoNotice => ({ ...base(r), side: "owner", creator: str(r.login) ?? String(r.username), username: String(r.username) })),
  ];
}

/** Puts a notice away for the side `user` is on. Nothing happens when the notice isn't theirs. */
export async function dismissRepoNotice(user: Pick<User, "id" | "authId">, creatorId: string, repo: string, now = Date.now()): Promise<void> {
  if (creatorId === user.id) {
    await query("UPDATE repo_notices SET creator_dismissed_at = ? WHERE creator_id = ? AND repo = ?", [now, creatorId, repo]);
    return;
  }
  const ownerId = githubId(user);
  if (ownerId) await query("UPDATE repo_notices SET owner_dismissed_at = ? WHERE creator_id = ? AND repo = ? AND owner_github_id = ?", [now, creatorId, repo, ownerId]);
}

/** Where the names in a notice lead, on the dashboard and in the emails. */
export const githubUrl = (path: string) => `https://github.com/${path}`;
/** Opens the report form on a creator's page (src/app/[username]/report-page.tsx). */
export const reportPath = (username: string) => `/${username}#report`;

const greeting = (name: string, fallback: string | null) => shortName(oneLine(name)) || fallback || "there";

export function repoAddedEmail(mail: { name: string; username: string | null; fullName: string; owner: string; organization: boolean }) {
  const { fullName, owner, organization } = mail;
  return noteFromRenan("The repo on your page isn't in your account", greeting(mail.name, mail.username), [
    ["You added ", { label: fullName, url: githubUrl(fullName) }, " to ", mail.username ? { label: "your page", url: `${appUrl()}/${mail.username}` } : "your page",
      `. On GitHub it belongs to ${organization ? "the " : ""}`, { label: organization ? owner : `@${owner}`, url: githubUrl(owner) },
      `${organization ? " organization" : ""}, not to your account.`],
    ["If you work on it, that's fine and you can keep it. Support on your page goes to you, so say in ",
      { label: "your description", url: `${appUrl()}/dashboard/settings#about` }, " how you're involved."],
    "If you picked it by mistake, you can change it here:",
    { label: "Change the project", url: `${appUrl()}/dashboard/settings#project` },
    ...(organization ? [] : [["If ", { label: `@${owner}`, url: githubUrl(owner) }, " has a buymeatokens account, they get a note about this too."]]),
  ], "You got this email because you added a project to your buymeatokens page.");
}

export function repoOwnerEmail(mail: { name: string; username: string | null; fullName: string; creator: string; creatorUsername: string }) {
  return noteFromRenan("Someone added your repo to their page", greeting(mail.name, mail.username), [
    [{ label: `@${mail.creator}`, url: githubUrl(mail.creator) }, " added your repo ", { label: mail.fullName, url: githubUrl(mail.fullName) }, " to ",
      { label: "their buymeatokens page", url: `${appUrl()}/${mail.creatorUsername}` }, ". Support on that page goes to them, not to you."],
    { label: "See their page", url: `${appUrl()}/${mail.creatorUsername}` },
    ["If you're fine with it, you don't need to do anything. If you're not, ", { label: "report the page", url: `${appUrl()}${reportPath(mail.creatorUsername)}` },
      " or just reply, and I'll look into it."],
  ], "You got this email because you own this repo on GitHub and have a buymeatokens account.");
}

/** SQL that is true while the delivery `d` was never tried, or was refused and may be tried again. */
const MAY_SEND = "(d.user_id IS NULL OR (d.status = 'failed' AND d.attempt_count < ? AND d.attempted_at <= ?))";

/** Called every minute by the email worker: first the lookups GitHub still owes us, then up to `limit` emails, none after `deadline`. */
export async function processRepoNotices(limit = 5, deadline = Infinity): Promise<Partial<Record<CreatorEmailResult, number>>> {
  await checkRepoOwners({ deadline });
  if (!liveEmailEnabled() || !emailConfigured()) return {};
  const now = Date.now();
  const retry = [MAX_ATTEMPTS, now - EMAIL_RETRY];
  const [added, owned] = await Promise.all([
    query(
      `SELECT n.*, u.id AS to_id, u.display_name, u.username, u.email FROM repo_notices n JOIN users u ON u.id = n.creator_id
       LEFT JOIN creator_email_deliveries d ON d.user_id = u.id AND d.template = 'repo-added-v1:' || n.repo
       WHERE n.owner_kind IN ('person', 'organization') AND n.removed_at IS NULL AND n.added_at <= ? AND n.added_at > ?
         AND NULLIF(u.email, '') IS NOT NULL AND ${MAY_SEND}
       ORDER BY n.added_at ASC LIMIT ?`,
      [now - EMAIL_DELAY, now - MAX_AGE, ...retry, limit],
    ),
    // No age limit: an owner who signs up later is told then. DISTINCT, since one creator is one email.
    query(
      `SELECT DISTINCT ON (o.id, c.id) n.*, o.id AS to_id, o.display_name, o.username, o.email, c.login AS creator_login, c.username AS creator_username
       FROM repo_notices n JOIN users o ON o.auth_id = 'github:' || n.owner_github_id JOIN users c ON c.id = n.creator_id
       LEFT JOIN creator_email_deliveries d ON d.user_id = o.id AND d.template = 'repo-owner-v1:' || c.id
       WHERE n.owner_kind = 'person' AND n.removed_at IS NULL AND n.owner_dismissed_at IS NULL AND n.added_at <= ?
         AND c.username IS NOT NULL AND c.hidden_at IS NULL AND NULLIF(o.email, '') IS NOT NULL AND ${MAY_SEND}
       ORDER BY o.id, c.id, n.added_at ASC LIMIT ?`,
      [now - EMAIL_DELAY, ...retry, limit],
    ),
  ]);
  const mails = [
    ...added.rows.map((r) => ({ row: r, template: creatorTemplate(String(r.repo)), message: () => repoAddedEmail({
      name: String(r.display_name), username: str(r.username), fullName: String(r.full_name), owner: String(r.owner_login), organization: r.owner_kind === "organization",
    }) })),
    ...owned.rows.map((r) => ({ row: r, template: ownerTemplate(String(r.creator_id)), message: () => repoOwnerEmail({
      name: String(r.display_name), username: str(r.username), fullName: String(r.full_name),
      creator: str(r.creator_login) ?? String(r.creator_username), creatorUsername: String(r.creator_username),
    }) })),
  ].slice(0, limit);
  const results: Partial<Record<CreatorEmailResult, number>> = {};
  for (const [index, { row, template, message }] of mails.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    if (Date.now() >= deadline) break;
    const result = await deliverOnce({ userId: String(row.to_id), template, to: String(row.email), ...message() });
    results[result] = (results[result] ?? 0) + 1;
  }
  return results;
}
