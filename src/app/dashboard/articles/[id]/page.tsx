import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogMarkdown } from "@/components/blog-markdown";
import type { ActionState } from "@/components/form-message";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { IN_REVIEW_MAX, getOwnArticle } from "@/lib/articles";
import { first } from "@/lib/format";
import { requireCreator } from "@/lib/session";
import { DeleteArticle, TakeBack } from "../article-controls";
import { ArticleEditor } from "../article-editor";
import { ArticleStatus } from "../article-status";

export const metadata: Metadata = { title: "Article" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** One article of the signed-in creator: the editor while it is theirs to change, the text as it is once it was sent. */
export default async function ArticlePage({ params, searchParams }: Props) {
  const user = await requireCreator();
  const article = await getOwnArticle(user.id, (await params).id);
  if (!article) notFound();
  const query = await searchParams;
  const { id, status, title, summary, body, note, slug } = article;
  const editable = status === "draft" || status === "returned";
  const initial: ActionState = first(query.full) === "1" ? { error: `Saved, but not sent: ${IN_REVIEW_MAX} of your articles are already in review.` }
    : first(query.saved) === "1" ? { message: "Draft saved." } : {};
  return (
    <div className="space-y-6">
      <p><TextLink look="quiet" href="/dashboard/articles">All articles</TextLink></p>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <PageTitle title={editable ? "Edit article" : title}><ArticleStatus status={status} /></PageTitle>
        <div className="flex flex-wrap items-start gap-2">
          {status === "published" && user.hiddenAt === null && <Button look="primary" size="sm" href={`/blog/creators/${slug}`}>View article</Button>}
          {!editable && <TakeBack id={id} published={status === "published"} />}
          <DeleteArticle id={id} title={title} />
        </div>
      </div>
      {status === "in_review" && <p className="max-w-2xl text-sm leading-relaxed text-muted">We&apos;re reading it. To change something, take it back, edit it and send it again.</p>}
      {status === "published" && (
        <p className="max-w-2xl text-sm leading-relaxed text-muted">
          To edit it, take it offline first. It goes back online at the same address once we&apos;ve read the new version. Your
          Writer badge stays while at least one article is published.
        </p>
      )}
      {status === "returned" && note && (
        <Card as="section" inset="standard">
          <CardHead title="What to change" />
          <p className="mt-2 max-w-3xl whitespace-pre-wrap leading-relaxed wrap-anywhere">{note}</p>
        </Card>
      )}
      {editable ? (
        <ArticleEditor key={id} id={id} saved={{ title, summary, body }} initial={initial} />
      ) : (
        <Card inset="standard">
          <div className="max-w-[720px] wrap-anywhere">
            <p className="mb-8 text-lg leading-relaxed text-muted">{summary}</p>
            <BlogMarkdown byCreator>{body}</BlogMarkdown>
          </div>
        </Card>
      )}
    </div>
  );
}
