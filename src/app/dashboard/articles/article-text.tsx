import { BlogMarkdown } from "@/components/blog-markdown";
import type { ArticleText as Text } from "@/lib/article-rules";

/** An article as visitors will read it, inside a card. */
export function ArticleText({ title, summary, body }: Text) {
  return (
    <>
      <h2 className="font-display text-title font-semibold leading-tight tracking-heading wrap-anywhere">{title || "Untitled"}</h2>
      {summary && <p className="mt-2 text-lead leading-relaxed text-muted wrap-anywhere">{summary}</p>}
      <div className="mt-6 border-t border-line pt-6 wrap-anywhere">
        {body.trim() ? <BlogMarkdown byCreator>{body}</BlogMarkdown> : <p className="text-sm text-muted">Nothing written yet.</p>}
      </div>
    </>
  );
}
