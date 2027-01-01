// What an article may be, for the editor in the browser and the server alike.

export const ARTICLE_TITLE_MAX = 100;
export const ARTICLE_SUMMARY_MAX = 240;
export const ARTICLE_BODY_MAX = 40_000;
/** Shorter than this is a post, not an article. Asked only when it is sent for review. */
export const ARTICLE_BODY_MIN = 1000;
export const ARTICLE_NOTE_MAX = 1000;

export const ARTICLE_STATUSES = ["draft", "in_review", "published", "returned"] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export type ArticleText = { title: string; summary: string; body: string };

/** What lists call an article. One that is saved while it is being written may not have a title yet. */
export const articleName = (title: string) => title || "Untitled";

/** What is wrong with the text, or null. A draft can be unfinished; the rest is asked when it is sent for review. */
export function articleError({ title, summary, body }: ArticleText, forReview: boolean): string | null {
  if ([title, summary, body].some((text) => text.includes("\0"))) return "The text has a character we can't save.";
  if (title.length > ARTICLE_TITLE_MAX) return `Keep the title under ${ARTICLE_TITLE_MAX} characters.`;
  if (summary.length > ARTICLE_SUMMARY_MAX) return `Keep the summary under ${ARTICLE_SUMMARY_MAX} characters.`;
  if (body.length > ARTICLE_BODY_MAX) return `Keep the article under ${ARTICLE_BODY_MAX.toLocaleString("en-US")} characters.`;
  if (!forReview) return null;
  if (!title) return "Give the article a title.";
  if (!summary) return "Add a summary, so people know what the article is about.";
  if (body.length < ARTICLE_BODY_MIN) return `Write at least ${ARTICLE_BODY_MIN.toLocaleString("en-US")} characters before you send it.`;
  return null;
}
