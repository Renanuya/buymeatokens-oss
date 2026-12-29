"use client";

import { useActionState, useEffect, useState } from "react";
import { BlogMarkdown } from "@/components/blog-markdown";
import { FormMessage, type ActionState } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { ARTICLE_BODY_MAX, ARTICLE_BODY_MIN, ARTICLE_SUMMARY_MAX, ARTICLE_TITLE_MAX, type ArticleText } from "@/lib/article-rules";
import { saveArticleAction } from "./actions";

const count = (n: number) => n.toLocaleString("en-US");

/** Write and preview an article, save it as a draft or send it for review. */
export function ArticleEditor({ id, saved, initial = {} }: { id?: string; saved: ArticleText; initial?: ActionState }) {
  const [state, action, pending] = useActionState(saveArticleAction, initial);
  const [article, setArticle] = useState(saved);
  const [view, setView] = useState<"write" | "preview">("write");
  // What the last answer was about: an edit after it makes "Draft saved." old news.
  const [answered, setAnswered] = useState({ state, article });
  if (answered.state !== state) setAnswered({ state, article });
  const fresh = answered.article === article;
  const unsaved = article !== saved && !(fresh && state.message);

  useEffect(() => {
    if (!unsaved || pending) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved, pending]);

  const set = (part: keyof ArticleText) => (event: { target: { value: string } }) => setArticle({ ...article, [part]: event.target.value });
  return (
    <form action={action}>
      {id && <input type="hidden" name="id" value={id} />}
      <Card inset="standard">
        <div className="max-w-xs">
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
              hint={`Markdown works: ## heading, **bold**, [link](https://…), lists and code blocks. Images aren't shown. ${count(article.body.length)} characters, at least ${count(ARTICLE_BODY_MIN)} to send it.`}
            >
              {(control) => <Textarea {...control} name="body" rows={20} value={article.body} onChange={set("body")} maxLength={ARTICLE_BODY_MAX} readOnly={pending} />}
            </Field>
          </div>
        </div>
        {view === "preview" && (
          <div className="mt-6 max-w-[720px]">
            <h2 className="display text-4xl wrap-anywhere">{article.title || "Untitled"}</h2>
            {article.summary && <p className="mt-4 text-lg leading-relaxed text-muted wrap-anywhere">{article.summary}</p>}
            <div className="mt-8 wrap-anywhere">
              {article.body.trim() ? <BlogMarkdown byCreator>{article.body}</BlogMarkdown> : <p className="text-muted">Nothing written yet.</p>}
            </div>
          </div>
        )}
      </Card>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
        Write from your own experience, in your own words. We read it before it goes online. By sending it you confirm that you
        wrote it and that we may show it on buymeatokens.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button look="primary" size="md" type="submit" name="intent" value="send" disabled={pending}>Send for review</Button>
        <Button look="secondary" size="md" type="submit" name="intent" value="save" disabled={pending}>Save draft</Button>
      </div>
      {fresh && <FormMessage state={state} className="mt-2" />}
    </form>
  );
}
