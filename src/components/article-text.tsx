import { BlogMarkdown } from "@/components/blog-markdown";
import { Heading } from "@/components/ui/heading";
import type { ArticleText as Text } from "@/lib/article-rules";

/** An article inside a card, for its author and for the admins: the title above the headings in it, all a step smaller than on the site. */
export function ArticleText({ title, summary, body }: Text) {
  return (
    <>
      <Heading size="section" className="wrap-anywhere">{title || "Untitled"}</Heading>
      {summary && <p className="mt-2 text-lead leading-relaxed text-prose wrap-anywhere">{summary}</p>}
      <div className="mt-6 border-t border-line pt-6 wrap-anywhere">
        {body.trim() ? <BlogMarkdown byCreator compact>{body}</BlogMarkdown> : <p className="text-sm text-muted">Nothing written yet.</p>}
      </div>
    </>
  );
}
