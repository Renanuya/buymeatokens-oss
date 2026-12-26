import { avatarType } from "./avatars";
import { newId } from "./crypto";
import { num, query, str, type Row } from "./db";
import { parseDay, text, type Parsed } from "./transparency-input";

export const STATUSES = {
  in_progress: "In progress",
  planned: "Planned",
  delayed: "Delayed",
  completed: "Completed",
  cancelled: "Cancelled",
} as const;
export type MilestoneStatus = keyof typeof STATUSES;

export const MAX_MILESTONES = 50;
export const MAX_UPDATES = 100;
export const COVER_MAX_BYTES = 500_000;

export type MilestoneInput = {
  title: string;
  description: string;
  status: MilestoneStatus;
  progress: number | null;
  targetDate: number | null;
  completedDate: number | null;
  githubUrl: string | null;
  isPublic: boolean;
};

export type ProjectUpdate = { id: string; milestoneId: string; body: string; at: number };
export type Milestone = MilestoneInput & { id: string; coverAt: number | null; updates: ProjectUpdate[] };

/** A repository, release, commit or pull request on github.com. Anything else is refused, as it ends up in a link. */
export function parseGithubUrl(input: string): string | null {
  try {
    const url = new URL(input);
    const onGithub = url.protocol === "https:" && url.host === "github.com" && !url.username && !url.password;
    return onGithub && url.pathname.split("/").filter(Boolean).length >= 2 && url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}

export function parseMilestoneForm(form: FormData, now = Date.now()): Parsed<MilestoneInput> {
  const title = text(form, "title");
  const description = text(form, "description");
  const status = text(form, "status");
  const progressInput = text(form, "progress");
  const targetInput = text(form, "targetDate");
  const completedInput = text(form, "completedDate");
  const githubInput = text(form, "githubUrl");

  if (!title || title.length > 100) return { error: "Give it a title of up to 100 characters." };
  if (description.length > 1000) return { error: "Keep the description under 1,000 characters." };
  if (!Object.hasOwn(STATUSES, status)) return { error: "Choose a status." };
  if (progressInput && !(/^\d{1,3}$/.test(progressInput) && Number(progressInput) <= 100)) {
    return { error: "Progress is a whole number from 0 to 100." };
  }
  const targetDate = targetInput ? parseDay(targetInput) : null;
  if (targetInput && targetDate === null) return { error: "That target date doesn't exist." };
  const githubUrl = githubInput ? parseGithubUrl(githubInput) : null;
  if (githubInput && !githubUrl) return { error: "Use a https://github.com/owner/repository link." };

  let completedDate: number | null = null;
  if (status === "completed") {
    completedDate = completedInput ? parseDay(completedInput) : Math.floor(now / 86_400_000) * 86_400_000;
    if (completedDate === null || completedDate > now) return { error: "The completion date can't be in the future." };
  }

  return {
    value: {
      title,
      description,
      status: status as MilestoneStatus,
      progress: status === "completed" ? 100 : progressInput ? Number(progressInput) : null,
      targetDate,
      completedDate,
      githubUrl,
      isPublic: form.get("isPublic") === "on",
    },
  };
}

// Booleans go in as 0 or 1. query() has no boolean argument, and postgres.js turns the string "true" into false for
// a boolean parameter. PGlite, which the tests use, doesn't, so they can't catch that.
const args = (m: MilestoneInput) => [
  m.title, m.description, m.status, m.progress, m.targetDate, m.completedDate, m.githubUrl, Number(m.isPublic),
];

/** Appends to the end of the list. Returns null once the creator is at the limit. */
export async function addMilestone(creatorId: string, input: MilestoneInput, now = Date.now()): Promise<string | null> {
  const id = newId();
  const rs = await query(
    `INSERT INTO project_milestones (title, description, status, progress, target_date, completed_date, github_url,
       is_public, id, creator_id, position, created_at, updated_at)
     SELECT ?, ?, ?, ?::smallint, ?::bigint, ?::bigint, ?, ?::int = 1, ?, ?, COALESCE(MAX(position), 0) + 1, ?::bigint, ?::bigint
     FROM project_milestones WHERE creator_id = ?
     HAVING COUNT(*) < ?::int`,
    [...args(input), id, creatorId, now, now, creatorId, MAX_MILESTONES],
  );
  return rs.rowsAffected > 0 ? id : null;
}

export async function updateMilestone(creatorId: string, id: string, input: MilestoneInput, now = Date.now()) {
  const rs = await query(
    `UPDATE project_milestones SET title = ?, description = ?, status = ?, progress = ?, target_date = ?,
       completed_date = ?, github_url = ?, is_public = ?::int = 1, updated_at = ?
     WHERE id = ? AND creator_id = ?`,
    [...args(input), now, id, creatorId],
  );
  return rs.rowsAffected > 0;
}

export async function deleteMilestone(creatorId: string, id: string) {
  const rs = await query("DELETE FROM project_milestones WHERE id = ? AND creator_id = ?", [id, creatorId]);
  return rs.rowsAffected > 0;
}

export async function moveMilestone(creatorId: string, id: string, direction: "up" | "down") {
  const rs = await query("SELECT id FROM project_milestones WHERE creator_id = ? ORDER BY position, id", [creatorId]);
  const ids = rs.rows.map((r) => String(r.id));
  const from = ids.indexOf(id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= ids.length) return false;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  // Renumber everything in one statement: two quick clicks can't leave two rows sharing a position.
  await query(
    `UPDATE project_milestones SET position = CASE id ${ids.map(() => "WHEN ? THEN ?::int").join(" ")} ELSE position END
     WHERE creator_id = ?`,
    [...ids.flatMap((rowId, index) => [rowId, index + 1]), creatorId],
  );
  return true;
}

export async function addUpdate(creatorId: string, milestoneId: string, body: string, now = Date.now()) {
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  const rs = await query(
    `INSERT INTO project_updates (id, milestone_id, body, created_at)
     SELECT ?, id, ?, ?::bigint FROM project_milestones
     WHERE id = ? AND creator_id = ? AND (SELECT COUNT(*) FROM project_updates WHERE milestone_id = ?) < ?::int`,
    [newId(), trimmed, now, milestoneId, creatorId, milestoneId, MAX_UPDATES],
  );
  return rs.rowsAffected > 0;
}

export async function deleteUpdate(creatorId: string, updateId: string) {
  const rs = await query(
    `DELETE FROM project_updates u USING project_milestones m
     WHERE u.id = ? AND m.id = u.milestone_id AND m.creator_id = ?`,
    [updateId, creatorId],
  );
  return rs.rowsAffected > 0;
}

/** The creator's milestones in their chosen order, each with its updates, newest first. */
export async function listMilestones(creatorId: string, { publicOnly }: { publicOnly: boolean }): Promise<Milestone[]> {
  const visible = publicOnly ? "AND m.is_public" : "";
  const [milestones, updates] = await Promise.all([
    query(
      `SELECT m.*, c.updated_at AS cover_at FROM project_milestones m
       LEFT JOIN milestone_covers c ON c.milestone_id = m.id
       WHERE m.creator_id = ? ${visible} ORDER BY m.position, m.id`,
      [creatorId],
    ),
    query(
      `SELECT u.* FROM project_updates u JOIN project_milestones m ON m.id = u.milestone_id
       WHERE m.creator_id = ? ${visible} ORDER BY u.created_at DESC, u.id`,
      [creatorId],
    ),
  ]);
  const all = updates.rows.map((u) => ({
    id: String(u.id),
    milestoneId: String(u.milestone_id),
    body: String(u.body),
    at: num(u.created_at) ?? 0,
  }));
  return milestones.rows.map((r: Row) => ({
    id: String(r.id),
    title: String(r.title),
    description: str(r.description) ?? "",
    status: String(r.status) as MilestoneStatus,
    progress: num(r.progress),
    targetDate: num(r.target_date),
    completedDate: num(r.completed_date),
    githubUrl: str(r.github_url),
    isPublic: r.is_public === true,
    coverAt: num(r.cover_at),
    updates: all.filter((u) => u.milestoneId === String(r.id)),
  }));
}

export async function saveCover(creatorId: string, milestoneId: string, bytes: Uint8Array, now = Date.now()) {
  const type = avatarType(bytes);
  if (!type || bytes.length > COVER_MAX_BYTES) return false;
  const rs = await query(
    `INSERT INTO milestone_covers (milestone_id, content_type, data, updated_at)
     SELECT id, ?, ?, ?::bigint FROM project_milestones WHERE id = ? AND creator_id = ?
     ON CONFLICT (milestone_id) DO UPDATE SET content_type = excluded.content_type, data = excluded.data, updated_at = excluded.updated_at`,
    [type, Buffer.from(bytes).toString("base64"), now, milestoneId, creatorId],
  );
  return rs.rowsAffected > 0;
}

export async function removeCover(creatorId: string, milestoneId: string) {
  await query(
    `DELETE FROM milestone_covers c USING project_milestones m
     WHERE c.milestone_id = ? AND m.id = c.milestone_id AND m.creator_id = ?`,
    [milestoneId, creatorId],
  );
}

/** A cover is visible to everyone once its milestone is published, and to the owner before that. */
export async function readCover(milestoneId: string, viewerId: string | null) {
  const row = (
    await query(
      `SELECT c.content_type, c.data, m.is_public FROM milestone_covers c
       JOIN project_milestones m ON m.id = c.milestone_id
       WHERE m.id = ? AND (m.is_public OR m.creator_id = ?)`,
      [milestoneId, viewerId],
    )
  ).rows[0];
  if (!row) return null;
  return {
    type: String(row.content_type),
    bytes: new Uint8Array(Buffer.from(String(row.data), "base64")),
    isPublic: row.is_public === true,
  };
}
