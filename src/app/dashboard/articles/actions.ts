"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { articleError } from "@/lib/article-rules";
import { ARTICLES_PER_CREATOR, IN_REVIEW_MAX, createArticle, deleteArticle, submitArticle, takeBackArticle, updateArticle } from "@/lib/articles";
import { needsConsent } from "@/lib/consent";
import { requireCreator } from "@/lib/session";

// An article ends up on a public page, so writing one waits until the creator has accepted the current Terms.
const CONSENT_FIRST = "Please accept the updated Terms in your dashboard first.";
const GONE = "This article can't be edited any more. Reload the page to see where it stands.";
const text = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();

/** Saves the article and, with the "Send for review" button, puts it in the queue. A new one gets its own address. */
export async function saveArticleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireCreator();
  if (needsConsent(user)) return { error: CONSENT_FIRST };
  const send = form.get("intent") === "send";
  const article = { title: text(form, "title").replace(/\s+/g, " "), summary: text(form, "summary").replace(/\s+/g, " "), body: text(form, "body") };
  const error = articleError(article, send);
  if (error) return { error };

  const existing = text(form, "id");
  if (existing && !(await updateArticle(user.id, existing, article))) return { error: GONE };
  const id = existing || (await createArticle(user.id, article));
  if (!id) return { error: `You have ${ARTICLES_PER_CREATOR} articles, which is the most one creator can have. Delete one first.` };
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
