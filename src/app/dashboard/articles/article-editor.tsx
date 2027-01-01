"use client";

import { useEffect, useRef, useState } from "react";
import { FormMessage, Message, type ActionState } from "@/components/form-message";
import { MarkdownToolbar, markdownShortcut } from "@/components/markdown-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { ARTICLE_BODY_MAX, ARTICLE_BODY_MIN, ARTICLE_SUMMARY_MAX, ARTICLE_TITLE_MAX, type ArticleText as Text } from "@/lib/article-rules";
import { ARTICLE_TOOLS } from "@/lib/markdown-format";
import { useLeaveGuard } from "@/components/use-leave-guard";
import { useArticleSaving } from "./use-article-saving";
import { ArticleText } from "@/components/article-text";

const count = (n: number) => n.toLocaleString("en-US");

/** Write and preview an article and send it for review. It saves itself as a draft along the way. */
export function ArticleEditor({ id, saved, initial = {} }: { id?: string; saved: Text; initial?: ActionState }) {
  const [article, setArticle] = useState(saved);
  const { state, action, pending, save, unsaved } = useArticleSaving({ id, saved, article, initial });
  const body = useRef<HTMLTextAreaElement>(null);
  const [view, setView] = useState<"write" | "preview">("write");
  // What the last answer was about: an edit after it makes "Draft saved." old news.
  const [answered, setAnswered] = useState({ state, article });
  if (answered.state !== state) setAnswered({ state, article });
  const fresh = answered.article === article;

  // Saving didn't work, so leaving would lose the text.
  useLeaveGuard(unsaved && !pending && save.state === "failed", "Leave without saving? Your latest changes to this article will be lost.");
  useEffect(() => {
    if (!unsaved || pending) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved, pending]);

  const set = (part: keyof Text) => (event: { target: { value: string } }) => setArticle({ ...article, [part]: event.target.value });
  return (
    <form action={action}>
      <Card inset="standard">
        <div className="@container">
          <Segmented label="View" value={view} options={[{ key: "write", label: "Write" }, { key: "preview", label: "Preview" }]} onChange={setView} />
        </div>
        {/* Hidden, not removed: the fields are what the form sends. */}
        <div hidden={view === "preview"} className="mt-6">
          <div className="space-y-5">
            <Field id="article-title" label="Title">
              {(control) => <Input {...control} name="title" value={article.title} onChange={set("title")} maxLength={ARTICLE_TITLE_MAX} autoComplete="off" readOnly={pending} />}
            </Field>
            <Field id="article-summary" label="Summary" hint={`One or two sentences, shown under the title and in lists. ${count(article.summary.length)} of ${ARTICLE_SUMMARY_MAX} characters.`}>
              {(control) => <Textarea {...control} name="summary" rows={3} value={article.summary} onChange={set("summary")} maxLength={ARTICLE_SUMMARY_MAX} readOnly={pending} />}
            </Field>
            <Field
              id="article-body"
              label="Article"
              aside={<MarkdownToolbar textarea={body} tools={ARTICLE_TOOLS} />}
              hint={`${count(article.body.length)} characters, at least ${count(ARTICLE_BODY_MIN)} to send it.`}
            >
              {(control) => <Textarea {...control} ref={body} onKeyDown={(event) => markdownShortcut(event, ARTICLE_TOOLS)} name="body" rows={20} value={article.body} onChange={set("body")} maxLength={ARTICLE_BODY_MAX} readOnly={pending} />}
            </Field>
          </div>
        </div>
        {view === "preview" && <div className="mt-6"><ArticleText {...article} /></div>}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button look="primary" size="md" type="submit" name="intent" value="send" disabled={pending}>Send for review</Button>
          <Button look="secondary" size="md" type="submit" name="intent" value="save" disabled={pending}>Save draft</Button>
          {save.state !== "idle" && save.state !== "failed" && (
            <p className="self-center text-sm text-muted">{unsaved ? "Saving…" : "Saved as a draft"}</p>
          )}
        </div>
        {fresh && (state.error || state.message) ? <FormMessage state={state} className="mt-2" />
          : save.state === "failed" && <Message role="alert" className="mt-2">{save.error}</Message>}
      </Card>
      <p className="mt-5 text-pretty text-note leading-relaxed text-muted">
        Write from your own experience, in your own words. We read it before it goes online. By sending it you confirm that you
        wrote it and that we may show it on buymeatokens.
      </p>
    </form>
  );
}
