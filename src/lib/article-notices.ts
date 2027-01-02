import { adminAuthIds } from "./access";
import { appUrl } from "./config";
import { deliverOnce } from "./creator-emails";
import { num, query } from "./db";
import { openForumPost, reviewCard } from "./discord";
import { DISCORD_ARTICLES_FORUM_ID } from "./discord-roles";
import { emailConfigured, liveEmailEnabled } from "./email";
import { detailRows, mailButton, mailText, renderMail } from "./email-layout";
import { formatDate } from "./format";
import { recordOpsEvent } from "./ops";

// Tells the team that articles wait for review: an email to every admin and a post per article in the team's Discord
// forum, sent by the minute worker. An admin gets at most one email per BATCH_MS, with everything sent for review since
// the last one, and the forum is filled at most as often, so nobody can flood either by sending the same article again
// and again.
//
// What was announced is remembered as the submitted_at of the (newest) article in an email or post. That number is also
// its claim, so overlapping workers can't send it twice.

export const BATCH_MS = 10 * 60 * 1000;
/** An article taken back right away tells nobody. It also keeps one from slipping in behind a newer one. */
export const SETTLE_MS = 60 * 1000;
const MAX_ATTEMPTS = 3;
/** The forum's refusals are mostly a missing permission, which takes a person to fix. */
const FORUM_RETRY_MS = 60 * 60 * 1000;
const TEMPLATE = "article-review-v1:";
const LISTED = 10;

type Waiting = { title: string; author: string; submittedAt: number };

/** The articles in the queue that arrived after `after`, oldest first. */
async function waitingSince(after: number, now: number): Promise<Waiting[]> {
  const rs = await query(
    `SELECT a.title, u.username, u.login, a.submitted_at FROM creator_articles a JOIN users u ON u.id = a.user_id
     WHERE a.status = 'in_review' AND a.submitted_at > ? AND a.submitted_at <= ? ORDER BY a.submitted_at, a.id`,
    [after, now - SETTLE_MS],
  );
  return rs.rows.map((r) => ({ title: String(r.title), author: String(r.username ?? r.login ?? "a creator"), submittedAt: num(r.submitted_at) ?? 0 }));
}

const reviewUrl = () => `${appUrl()}/admin/articles`;

export function reviewEmail(articles: Waiting[]) {
  const one = articles.length === 1;
  const subject = one ? "An article is waiting for review" : `${articles.length} articles are waiting for review`;
  const intro = one ? "A creator sent an article for review. It goes online once you publish it." : "Creators sent these articles for review. They go online once you publish them.";
  const more = articles.length - LISTED;
  const rows = articles.slice(0, LISTED).map((a) => ({ label: a.title, note: `by ${a.author}`, value: formatDate(a.submittedAt), strong: true }));
  const rest = more > 0 ? [`…and ${more} more.`] : [];
  const button = one ? "Review the article" : "Review the articles";
  const reason = "You got this email because you're an admin of buymeatokens.";
  return {
    subject,
    text: [intro, ...rows.map((r) => `${r.label}\n${r.note}, ${r.value}`), ...rest, `${button}: ${reviewUrl()}`, reason].join("\n\n"),
    html: renderMail({
      title: subject,
      body: [mailText(intro), detailRows(rows), ...rest.map(mailText), mailButton(button, reviewUrl())].join("\n"),
      reason,
    }),
  };
}

const newest = (articles: Waiting[]) => articles[articles.length - 1].submittedAt;

async function emailAdmin(admin: { id: string; email: string }, now: number) {
  const last = (await query(
    `SELECT MAX(split_part(template, ':', 2)::bigint) AS up_to, MAX(attempted_at) AS at FROM creator_email_deliveries
     WHERE user_id = ? AND template LIKE '${TEMPLATE}%' AND status <> 'failed'`,
    [admin.id],
  )).rows[0];
  if ((num(last?.at) ?? 0) > now - BATCH_MS) return "none";
  const articles = await waitingSince(num(last?.up_to) ?? 0, now);
  if (!articles.length) return "none";
  const result = await deliverOnce({ userId: admin.id, template: `${TEMPLATE}${newest(articles)}`, to: admin.email, ...reviewEmail(articles) });
  if (result === "failed" || result === "unknown") await recordOpsEvent("[email] article notice not sent", [`status ${result}`]);
  return result;
}

/** Opens a post per article, oldest first. It stops at a refusal, so the articles after it can't hide the one that failed. */
async function postToForum(now: number, deadline: number) {
  if (!process.env.DISCORD_BOT_TOKEN) return "none";
  const last = (await query("SELECT MAX(up_to) AS up_to, MAX(attempted_at) AS at FROM article_review_posts WHERE status <> 'failed'")).rows[0];
  if ((num(last?.at) ?? 0) > now - BATCH_MS) return "none";
  const articles = await waitingSince(num(last?.up_to) ?? 0, now);
  let status = "none";
  for (const article of articles.slice(0, LISTED)) {
    if (Date.now() >= deadline) break;
    const claim = await query(
      `INSERT INTO article_review_posts (up_to, status, attempted_at) VALUES (?, 'sending', ?)
       ON CONFLICT (up_to) DO UPDATE SET status = 'sending', attempted_at = excluded.attempted_at, attempt_count = article_review_posts.attempt_count + 1
       WHERE article_review_posts.status = 'failed' AND article_review_posts.attempt_count < ? AND article_review_posts.retry_at <= ?
       RETURNING up_to`,
      // Each further article waiting gives the first one new attempts.
      [article.submittedAt, now, MAX_ATTEMPTS * articles.length, now],
    );
    if (!claim.rows.length) return status === "none" ? "skipped" : status;
    const outcome = await openForumPost(DISCORD_ARTICLES_FORUM_ID, `Article by ${article.author}`, reviewCard(article, reviewUrl()));
    status = outcome.status === "sent" || outcome.status === "unknown" ? outcome.status : "failed";
    const wait = outcome.status === "rate_limited" ? outcome.retryAfterMs : FORUM_RETRY_MS;
    await query("UPDATE article_review_posts SET status = ?, retry_at = ? WHERE up_to = ?", [status, status === "failed" ? now + wait : null, article.submittedAt]);
    if (status !== "sent") await recordOpsEvent("[discord] article notice not sent", [`status ${outcome.status}`]);
    if (status === "failed") break;
  }
  return status;
}

/** Called every minute by the email worker. Nothing is sent after `deadline`; the rest goes out on the next tick. */
export async function processArticleNotices(deadline = Infinity): Promise<{ discord: string; emails: string[] }> {
  const result = { discord: "none", emails: [] as string[] };
  if (!liveEmailEnabled()) return result;
  if (Date.now() < deadline) result.discord = await postToForum(Date.now(), deadline);
  const ids = adminAuthIds();
  if (!ids.length || !emailConfigured()) return result;
  const admins = await query(`SELECT id, email FROM users WHERE auth_id IN (${ids.map(() => "?").join(", ")}) AND NULLIF(email, '') IS NOT NULL ORDER BY id`, ids);
  for (const admin of admins.rows) {
    if (Date.now() >= deadline) break;
    result.emails.push(await emailAdmin({ id: String(admin.id), email: String(admin.email) }, Date.now()));
  }
  return result;
}
