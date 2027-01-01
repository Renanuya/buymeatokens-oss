"use client";

import { useActionState, useEffect, useEffectEvent, useRef, useState } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import type { ArticleText } from "@/lib/article-rules";
import { autosaveArticleAction, saveArticleAction } from "./actions";

/** From the first unsaved change to the save. Typing on doesn't put it off, so a few seconds are all that can be lost. */
const WAIT_MS = 3000;
const RETRY_MS = 10_000;
const NEW_PATH = "/dashboard/articles/new";

type Save = { state: "idle" | "saving" | "saved" } | { state: "failed"; error: string; /** The text that saving again won't help. */ refused?: ArticleText };

/**
 * Saves an article while it is being written. `id` is the saved article's; without one the first save makes a draft,
 * and the page takes that draft's address. `action` is the form's: the two buttons save at once.
 */
export function useArticleSaving({ id, saved, article, initial }: { id?: string; saved: ArticleText; article: ArticleText; initial: ActionState }) {
  const [stored, setStored] = useState(saved);
  const [save, setSave] = useState<Save>({ state: "idle" });
  // Picked here and sent with every save, so that no save can make a second draft of this text.
  const newId = useRef("");
  const mounted = useRef(true);
  const router = useRouter();
  const unsaved = article !== stored;
  const empty = !article.title.trim() && !article.summary.trim() && !article.body.trim();

  const ids = () => ({ id: id ?? (newId.current ||= crypto.randomUUID()), isNew: !id });
  const [state, action, pending] = useActionState(async (prev: ActionState, form: FormData): Promise<ActionState> => {
    const target = ids();
    form.set(target.isNew ? "newId" : "id", target.id);
    try {
      const answer = await saveArticleAction(prev, form);
      if (!answer.error) setStored(article);
      return answer;
    } catch (error) {
      unstable_rethrow(error); // the redirect after a save
      return { error: "Not saved. Try again." };
    }
  }, initial);
  const run = async () => {
    setSave({ state: "saving" });
    try {
      const { id: target, isNew } = ids();
      const { error } = await autosaveArticleAction({ id: target, isNew, ...article });
      if (error) return setSave({ state: "failed", error, refused: article });
      setStored(article);
      setSave({ state: "saved" });
      // So that reloading the page opens the draft. Not after the author went to another page.
      if (isNew && mounted.current && window.location.pathname === NEW_PATH) window.history.replaceState(null, "", `/dashboard/articles/${target}`);
    } catch {
      setSave({ state: "failed", error: "Not saved. We'll try again in a moment." });
    }
  };

  const refused = save.state === "failed" && save.refused === article;
  const due = unsaved && !empty && !pending && !refused && save.state !== "saving";
  const saveNow = useEffectEvent(() => void run());
  const delay = save.state === "failed" && !save.refused ? RETRY_MS : WAIT_MS;
  useEffect(() => {
    if (!due) return;
    const timer = setTimeout(saveNow, delay);
    return () => clearTimeout(timer);
  }, [due, delay]);

  // Leaving for another page of the site, or another tab, doesn't wait for the timer.
  const flush = useEffectEvent(() => {
    if (unsaved && !empty && !pending && !refused) void run();
  });
  useEffect(() => {
    mounted.current = true;
    const hidden = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      mounted.current = false;
      flush();
    };
  }, []);

  // Back to a draft that was started here: the browser kept the empty "New article" page under the draft's address.
  useEffect(() => {
    if (!id && window.location.pathname !== NEW_PATH) router.replace(window.location.pathname);
  }, [id, router]);

  return { state, action, pending, save, unsaved: unsaved && !empty };
}
