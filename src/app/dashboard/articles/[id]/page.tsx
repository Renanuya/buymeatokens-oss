import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { articleName } from "@/lib/article-rules";
import { IN_REVIEW_MAX, getOwnArticle } from "@/lib/articles";
import { first } from "@/lib/format";
import { requireCreator } from "@/lib/session";
import { SettingRow } from "../../account/settings-rows";
import { DeleteRow, TakeBackRow } from "../article-controls";
import { ArticleEditor } from "../article-editor";
import { ArticlePage } from "../article-page";
import { ArticleStatus } from "../article-status";
import { ArticleText } from "@/components/article-text";

export const metadata: Metadata = { title: "Article" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** One article of the signed-in creator: the editor while it is theirs to change, the text as it is once it was sent. */
export default async function OwnArticlePage({ params, searchParams }: Props) {
  const user = await requireCreator();
  const article = await getOwnArticle(user.id, (await params).id);
  if (!article) notFound();
  const query = await searchParams;
  const { id, status, title, summary, body, note, slug } = article;
  const editable = status === "draft" || status === "returned";
  const initial: ActionState = first(query.full) === "1" ? { error: `Saved, but not sent: ${IN_REVIEW_MAX} of your articles are already in review.` }
    : first(query.saved) === "1" ? { message: "Draft saved." } : {};
  return (
    <ArticlePage title={editable ? "Edit article" : "Your article"} line={<ArticleStatus status={status} />}>
      {status === "returned" && note && (
        <Card as="section" inset="standard">
          <CardHead title="What to change" />
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere">{note}</p>
        </Card>
      )}
      {editable ? (
        <ArticleEditor key={id} id={id} saved={{ title, summary, body }} initial={initial} />
      ) : (
        <Card inset="standard"><ArticleText title={title} summary={summary} body={body} /></Card>
      )}
      <Card inset="none" className="divide-y divide-line">
        {status === "published" && user.hiddenAt === null && (
          <SettingRow
            heading="h2"
            title="On the site"
            line="On the blog and on your page, with the Writer badge."
            control={<Button look="secondary" size="xs" href={`/blog/creators/${slug}`}>View article</Button>}
          />
        )}
        {!editable && <TakeBackRow id={id} published={status === "published"} />}
        <DeleteRow id={id} title={articleName(title)} />
      </Card>
    </ArticlePage>
  );
}
