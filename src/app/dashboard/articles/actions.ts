"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { articleError, type ArticleText } from "@/lib/article-rules";
import { ARTICLES_PER_CREATOR, IN_REVIEW_MAX, createArticle, deleteArticle, getOwnArticle, submitArticle, takeBackArticle, updateArticle } from "@/lib/articles";
import { needsConsent } from "@/lib/consent";
import { newId } from "@/lib/crypto";
import { getCurrentUser, requireCreator } from "@/lib/session";

// An article ends up on a public page, so writing one waits until the creator has accepted the current Terms.
const CONSENT_FIRST = "Please accept the updated Terms in your dashboard first.";
const GONE = "This article can't be edited any more. Reload the page to see where it stands.";
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TOO_MANY = `You have ${ARTICLES_PER_CREATOR} articles, which is the most one creator can have. Delete one first.`;
const clean = (value: unknown) => String(value ?? "").replace(/\r\n/g, "\n").trim();
const text = (form: FormData, name: string) => clean(form.get(name));
const articleText = (part: (name: keyof ArticleText) => unknown): ArticleText => ({
  title: clean(part("title")).replace(/\s+/g, " "), summary: clean(part("summary")).replace(/\s+/g, " "), body: clean(part("body")),
});

/**
 * Saves a new article under the id its editor picked. The editor sends the same id every time, so a save whose answer got
 * lost, or two at once, never make two drafts of one text. Returns what to tell the author, or null when it is saved.
 */
async function saveNew(userId: string, id: string, article: ArticleText): Promise<string | null> {
  if (!UUID_RE.test(id)) return GONE;
  if (await updateArticle(userId, id, article)) return null;
  if (await createArticle(userId, article, Date.now(), id)) return null;
  // Someone else's id, one that was sent for review meanwhile, or one a save at the same moment has just made.
  if (await updateArticle(userId, id, article)) return null;
  return (await getOwnArticle(userId, id)) ? GONE : TOO_MANY;
}

/**
 * Saves what is being written, a few seconds after a change. It never sends the author anywhere else, which would take
 * the text off the screen: not even to the login page.
 */
export async function autosaveArticleAction(input: { id: string; isNew: boolean } & ArticleText): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user?.username) return { error: "You're logged out. Log in again in another tab, then keep writing here." };
  if (needsConsent(user)) return { error: CONSENT_FIRST };
  const article = articleText((name) => input[name]);
  const error = articleError(article, false);
  if (error) return { error };
  const id = clean(input.id);
  const problem = input.isNew ? await saveNew(user.id, id, article) : (await updateArticle(user.id, id, article)) ? null : GONE;
  return problem ? { error: problem } : {};
}

/**
 * Saves the article and, with the "Send for review" button, puts it in the queue. A new one (`newId`, picked by its
 * editor) gets its own address.
 */
export async function saveArticleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireCreator();
  if (needsConsent(user)) return { error: CONSENT_FIRST };
  const send = form.get("intent") === "send";
  const article = articleText((name) => form.get(name));
  const error = articleError(article, send);
  if (error) return { error };

  const existing = text(form, "id");
  if (existing && !(await updateArticle(user.id, existing, article))) return { error: GONE };
  const id = existing || (text(form, "newId") || newId());
  const problem = existing ? null : await saveNew(user.id, id, article);
  if (problem) return { error: problem };
  revalidatePath("/dashboard/articles");

  if (send) {
    const result = await submitArticle(user.id, id);
    if (result === "sent") redirect("/dashboard/articles?sent=1");
    // Saved either way. A new one moves to its own address, or a second try would save it twice.
    if (existing) return { error: result === "full" ? `Saved, but not sent: ${IN_REVIEW_MAX} of your articles are already in review.` : GONE };
    redirect(`/dashboard/articles/${id}?full=1`);
  }
  if (!existing) redirect(`/dashboard/articles/${id}?saved=1`);
  return { message: "Draft saved." };
}

/** Out of the queue, or off the site, and back to a draft. */
export async function takeBackArticleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireCreator();
  const done = await takeBackArticle(user.id, text(form, "id"));
  revalidatePath("/dashboard/articles", "layout");
  return done ? {} : { error: GONE };
}

export async function deleteArticleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireCreator();
  await deleteArticle(user.id, text(form, "id"));
  revalidatePath("/dashboard/articles");
  redirect("/dashboard/articles");
}
