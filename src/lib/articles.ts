// Articles creators write from their own experience. Nobody but an admin can make one public: the author sends it for
// review, an admin publishes it or sends it back with a note (/admin/articles). A published article can't be edited in
// place, or the review would mean nothing: the author takes it back first, and it is reviewed again.
// A creator with a published article has the Writer badge.

import { ARTICLE_STATUSES, type ArticleStatus, type ArticleText } from "./article-rules";
import { devLoginEnabled } from "./config";
import { newId, randomToken } from "./crypto";
import { num, query, str, type Row } from "./db";
import { hasNul } from "./format";
import { slugify } from "./slug";

export const ARTICLES_PER_CREATOR = 50;
/** How many of one creator's articles can wait for review at once, so nobody fills the queue. */
export const IN_REVIEW_MAX = 3;
export const ARTICLES_PAGE_SIZE = 12;
/** On the creator's own page. */
export const ARTICLES_ON_PAGE = 3;

export type Article = ArticleText & {
  id: string;
  slug: string | null;
  status: ArticleStatus;
  /** What the admin who sent it back or took it down wrote to the author. */
  note: string;
  updatedAt: number;
  submittedAt: number | null;
  publishedAt: number | null;
};
export type ArticleAuthor = { id: string; username: string; name: string; avatarUrl: string | null; projectName: string | null; projectUrl: string | null };
export type AuthoredArticle = Article & { author: ArticleAuthor };
export type PublicArticle = AuthoredArticle & { slug: string; publishedAt: number };

const AUTHORED = `SELECT a.*, u.username, u.display_name, u.avatar_url, u.project_name, u.project_url
  FROM creator_articles a JOIN users u ON u.id = a.user_id`;

/** A hidden creator's articles are hidden too. Development accounts count only where that login is on. */
const publicSql = () =>
  `a.status = 'published' AND u.username IS NOT NULL AND u.hidden_at IS NULL${devLoginEnabled() ? "" : " AND u.auth_id NOT LIKE 'dev:%'"}`;

function toArticle(r: Row): Article {
  return {
    id: String(r.id),
    slug: str(r.slug),
    title: String(r.title),
    summary: String(r.summary),
    body: String(r.body),
    status: r.status as ArticleStatus,
    note: String(r.note),
    updatedAt: num(r.updated_at) ?? 0,
    submittedAt: num(r.submitted_at),
    publishedAt: num(r.published_at),
  };
}

function toAuthored(r: Row): AuthoredArticle {
  const username = str(r.username) ?? "";
  return {
    ...toArticle(r),
    author: {
      id: String(r.user_id),
      username,
      name: str(r.display_name) || username || "Creator",
      avatarUrl: str(r.avatar_url),
      projectName: str(r.project_name),
      projectUrl: str(r.project_url),
    },
  };
}

// The author's side. Every statement names the author, so an id from someone else's article finds nothing.

export async function listOwnArticles(userId: string): Promise<Article[]> {
  const rs = await query("SELECT * FROM creator_articles WHERE user_id = ? ORDER BY updated_at DESC, id", [userId]);
  return rs.rows.map(toArticle);
}

export async function getOwnArticle(userId: string, id: string): Promise<Article | null> {
  if (hasNul(id)) return null;
  const row = (await query("SELECT * FROM creator_articles WHERE id = ? AND user_id = ?", [id, userId])).rows[0];
  return row ? toArticle(row) : null;
}

/** Saves a new draft. Null when the creator has as many articles as one can have, or the id is taken. */
export async function createArticle(userId: string, text: ArticleText, now = Date.now(), id = newId()): Promise<string | null> {
  const rs = await query(
    `INSERT INTO creator_articles (id, user_id, title, summary, body, created_at, updated_at)
     SELECT ?::text, ?::text, ?::text, ?::text, ?::text, ?::bigint, ?::bigint
     WHERE (SELECT COUNT(*) FROM creator_articles WHERE user_id = ?) < ?::int
     ON CONFLICT (id) DO NOTHING RETURNING id`,
    [id, userId, text.title, text.summary, text.body, now, now, userId, ARTICLES_PER_CREATOR],
  );
  return str(rs.rows[0]?.id);
}

/** Saves a draft or an article that was sent back. False when it is gone, in review or published. */
export async function updateArticle(userId: string, id: string, text: ArticleText, now = Date.now()): Promise<boolean> {
  const rs = await query(
    `UPDATE creator_articles SET title = ?, summary = ?, body = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND status IN ('draft', 'returned') RETURNING id`,
    [text.title, text.summary, text.body, now, id, userId],
  );
  return rs.rows.length > 0;
}

/** Puts a saved article in the review queue. "full" when too many of the creator's articles already wait there. */
export async function submitArticle(userId: string, id: string, now = Date.now()): Promise<"sent" | "full" | "gone"> {
  const rs = await query(
    `UPDATE creator_articles SET status = 'in_review', note = '', submitted_at = ?
     WHERE id = ? AND user_id = ? AND status IN ('draft', 'returned')
       AND (SELECT COUNT(*) FROM creator_articles WHERE user_id = ? AND status = 'in_review') < ?::int
     RETURNING id`,
    [now, id, userId, userId, IN_REVIEW_MAX],
  );
  if (rs.rows.length) return "sent";
  const article = await getOwnArticle(userId, id);
  return article && (article.status === "draft" || article.status === "returned") ? "full" : "gone";
}

/** Takes an article out of the review queue, or off the site, so its author can edit it. */
export async function takeBackArticle(userId: string, id: string, now = Date.now()): Promise<boolean> {
  const rs = await query(
    `UPDATE creator_articles SET status = 'draft', updated_at = ?
     WHERE id = ? AND user_id = ? AND status IN ('in_review', 'published') RETURNING id`,
    [now, id, userId],
  );
  return rs.rows.length > 0;
}

export async function deleteArticle(userId: string, id: string): Promise<boolean> {
  return (await query("DELETE FROM creator_articles WHERE id = ? AND user_id = ? RETURNING id", [id, userId])).rows.length > 0;
}

// What everyone can read.

/** One page of the published articles, newest first. */
export async function listPublicArticles(requested = 1, size = ARTICLES_PAGE_SIZE): Promise<{ articles: PublicArticle[]; total: number; page: number; pages: number }> {
  const where = publicSql();
  const count = await query(`SELECT COUNT(*)::int AS n FROM creator_articles a JOIN users u ON u.id = a.user_id WHERE ${where}`);
  const total = num(count.rows[0]?.n) ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requested) ? requested : 1));
  const rs = await query(`${AUTHORED} WHERE ${where} ORDER BY a.published_at DESC, a.id LIMIT ?::int OFFSET ?::int`, [size, (page - 1) * size]);
  return { articles: rs.rows.map((r) => toAuthored(r) as PublicArticle), total, page, pages };
}

export async function getPublicArticle(slug: string): Promise<PublicArticle | null> {
  if (hasNul(slug)) return null;
  const row = (await query(`${AUTHORED} WHERE a.slug = ? AND ${publicSql()}`, [slug])).rows[0];
  return row ? (toAuthored(row) as PublicArticle) : null;
}

/** The creator's latest published articles, for their page. Any at all means they have the Writer badge. */
export async function articlesBy(userId: string): Promise<{ slug: string; title: string; summary: string }[]> {
  const rs = await query(
    "SELECT slug, title, summary FROM creator_articles WHERE user_id = ? AND status = 'published' ORDER BY published_at DESC, id LIMIT ?::int",
    [userId, ARTICLES_ON_PAGE],
  );
  return rs.rows.map((r) => ({ slug: String(r.slug), title: String(r.title), summary: String(r.summary) }));
}

/** Addresses for the sitemap. */
export async function listArticleSlugs(): Promise<{ slug: string; publishedAt: number }[]> {
  const rs = await query(
    `SELECT a.slug, a.published_at FROM creator_articles a JOIN users u ON u.id = a.user_id
     WHERE ${publicSql()} ORDER BY a.published_at DESC LIMIT 5000`,
  );
  return rs.rows.map((r) => ({ slug: String(r.slug), publishedAt: num(r.published_at) ?? 0 }));
}

// The admins' side.

/** The views of the admin list. Drafts are private to their author, so they aren't one. */
export const REVIEW_STATUSES = ["in_review", "published", "returned"] as const satisfies readonly (typeof ARTICLE_STATUSES)[number][];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export async function articleCounts(): Promise<Record<ReviewStatus, number>> {
  const rs = await query("SELECT status, COUNT(*)::int AS n FROM creator_articles GROUP BY status");
  const of = (status: ReviewStatus) => num(rs.rows.find((r) => r.status === status)?.n) ?? 0;
  return { in_review: of("in_review"), published: of("published"), returned: of("returned") };
}

export const articlesToReview = async () => (await articleCounts()).in_review;

/** One page of an admin view: what waits by who waited longest, the rest by the latest decision. */
export async function listArticlesForReview(status: ReviewStatus, requested = 1): Promise<{ articles: AuthoredArticle[]; page: number; pages: number }> {
  const pages = Math.max(1, Math.ceil((await articleCounts())[status] / ARTICLES_PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requested) ? requested : 1));
  const order = status === "in_review" ? "a.submitted_at" : "a.reviewed_at DESC";
  const rs = await query(`${AUTHORED} WHERE a.status = ? ORDER BY ${order}, a.id LIMIT ?::int OFFSET ?::int`, [status, ARTICLES_PAGE_SIZE, (page - 1) * ARTICLES_PAGE_SIZE]);
  return { articles: rs.rows.map(toAuthored), page, pages };
}

/** The title in the address, with a random end so that two articles never want the same one. */
export function articleSlug(title: string): string {
  // Turkish "ı" is a letter of its own, which slugify would drop.
  const words = slugify(title.replace(/ı/g, "i")).replace(/^-+/, "").slice(0, 70).replace(/-+$/, "");
  const end = randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, "0");
  return words ? `${words}-${end}` : end;
}

const DECISIONS = {
  publish: { from: "in_review", to: "published", action: "publish_article" },
  return: { from: "in_review", to: "returned", action: "return_article" },
  take_down: { from: "published", to: "returned", action: "take_down_article" },
} as const satisfies Record<string, { from: ArticleStatus; to: ArticleStatus; action: string }>;
export type ArticleDecision = keyof typeof DECISIONS;
export const isArticleDecision = (value: string): value is ArticleDecision => Object.hasOwn(DECISIONS, value);

/**
 * Records an admin's decision, in one statement with who made it. `updatedAt` is the version the admin read: if the
 * author changed the article since, or another admin was first, nothing happens and it returns false.
 */
export async function decideArticle(adminId: string, id: string, decision: ArticleDecision, note: string, updatedAt: number, now = Date.now()): Promise<boolean> {
  if (hasNul(id)) return false;
  const { from, to, action } = DECISIONS[decision];
  const title = str((await query("SELECT title FROM creator_articles WHERE id = ?", [id])).rows[0]?.title);
  if (title === null) return false;
  const rs = await query(
    `WITH changed AS (
       UPDATE creator_articles SET status = ?::text, note = ?::text, reviewed_at = ?::bigint,
         slug = CASE WHEN ?::text = 'published' THEN COALESCE(slug, ?::text) ELSE slug END,
         published_at = CASE WHEN ?::text = 'published' THEN COALESCE(published_at, ?::bigint) ELSE published_at END
       WHERE id = ? AND status = ?::text AND updated_at = ?::bigint
       RETURNING user_id, title
     )
     INSERT INTO admin_actions (id, user_id, admin_id, action, reason, created_at)
     SELECT ?::text, user_id, ?::text, ?::text, title, ?::bigint FROM changed RETURNING id`,
    [to, note, now, to, articleSlug(title), to, now, id, from, updatedAt, newId(), adminId, action, now],
  );
  return rs.rows.length > 0;
}
