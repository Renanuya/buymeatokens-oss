"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { isAdmin } from "@/lib/access";
import { ARTICLE_NOTE_MAX } from "@/lib/article-rules";
import { decideArticle, isArticleDecision } from "@/lib/articles";
import { hasNul } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

/** Publishes an article, sends it back or takes it down. The last two need a note, which its author reads. */
export async function decideArticleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await getCurrentUser();
  if (!admin || !isAdmin(admin)) notFound();
  const decision = String(form.get("decision") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const version = Number(form.get("version"));
  if (!isArticleDecision(decision) || !Number.isSafeInteger(version)) return { error: "Choose a decision." };
  if (hasNul(note) || note.length > ARTICLE_NOTE_MAX) return { error: `Keep the note under ${ARTICLE_NOTE_MAX} characters.` };
  if (decision !== "publish" && !note) return { error: "Write a note, so the author knows what to change." };
  const done = await decideArticle(admin.id, String(form.get("id") ?? ""), decision, decision === "publish" ? "" : note, version);
  // Every admin page has the number of waiting articles in its tabs.
  revalidatePath("/admin", "layout");
  return done ? {} : { error: "This article changed since you opened it. Reload the page and read it again." };
}
