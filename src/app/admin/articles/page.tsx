import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BlogMarkdown } from "@/components/blog-markdown";
import { SolidGlyph } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { isAdmin } from "@/lib/access";
import { REVIEW_STATUSES, articleCounts, listArticlesForReview, type AuthoredArticle, type ReviewStatus } from "@/lib/articles";
import { readingMinutes } from "@/lib/blog";
import { first } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, ViewTabs } from "../admin-page";
import { BackToList, ListDetail, ListRow } from "../list-detail";
import { Pager } from "../pager";
import { Nothing } from "../section-card";
import { When } from "../when";
import { DecisionForm } from "./decision-form";

export const metadata: Metadata = { title: "Admin · Articles", robots: { index: false } };
export const dynamic = "force-dynamic";

const TABS: Record<ReviewStatus, string> = { in_review: "To review", published: "Published", returned: "Sent back" };
const EMPTY: Record<ReviewStatus, string> = {
  in_review: "No articles are waiting for you.",
  published: "No articles have been published yet.",
  returned: "No articles are with their authors for changes.",
};

function articlesHref(status: ReviewStatus, page = 1, open?: string): string {
  const params = new URLSearchParams();
  if (status !== "in_review") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  if (open) params.set("open", open);
  return `/admin/articles${params.size ? `?${params}` : ""}`;
}

/** One article to read in full, as visitors would see it, and what to do with it. */
function ArticleDetail({ article, listHref }: { article: AuthoredArticle; listHref: string }) {
  const { author, status } = article;
  return (
    <Card as="section" inset="standard" aria-label={article.title}>
      <BackToList href={listHref}>All articles</BackToList>
      <div className="wrap-anywhere"><CardHead title={article.title} /></div>
      <p className="mt-2 leading-relaxed text-muted wrap-anywhere">{article.summary}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line p-4">
        <Avatar name={author.name} url={author.avatarUrl} className="size-10 text-sm" />
        <div className="min-w-0 flex-1 basis-40">
          <p className="font-semibold wrap-anywhere">{author.name}</p>
          <p className="text-sm text-muted wrap-anywhere">{author.projectName || `/${author.username}`} · {readingMinutes(article.body)} min read</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status === "published" && <Button look="secondary" size="sm" href={`/blog/creators/${article.slug}`} target="_blank"><SolidGlyph name="external-link" className="size-3.5" />Open</Button>}
          <Button look="secondary" size="sm" href={`/admin/creators/${encodeURIComponent(author.id)}`}>Creator</Button>
        </div>
      </div>
      <div className="mt-6 wrap-anywhere"><BlogMarkdown byCreator>{article.body}</BlogMarkdown></div>
      {status === "returned" ? (
        <div className="mt-5 border-t border-line pt-5 text-sm">
          <p className="font-semibold">Your note to the author</p>
          <p className="mt-1 whitespace-pre-wrap text-muted wrap-anywhere">{article.note}</p>
        </div>
      ) : (
        <DecisionForm key={`${article.id} ${article.updatedAt}`} id={article.id} version={article.updatedAt} published={status === "published"} />
      )}
    </Card>
  );
}

export default async function AdminArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const status = REVIEW_STATUSES.find((s) => s === first(params.status)) ?? "in_review";
  const [counts, { articles, page, pages }] = await Promise.all([articleCounts(), listArticlesForReview(status, Number(first(params.page) ?? 1))]);
  const asOpen = articles.find((article) => article.id === first(params.open));
  const shown = asOpen ?? articles[0];
  return (
    <AdminPage title="Articles" line="What creators wrote. Nothing goes online until you publish it.">
      <ViewTabs label="Article status" items={REVIEW_STATUSES.map((s) => ({ href: articlesHref(s), label: TABS[s], count: counts[s], current: s === status }))} />
      {shown ? (
        <ListDetail
          opened={Boolean(asOpen)}
          list={
            <>
              <ul className="divide-y divide-line">
                {articles.map((article) => (
                  <li key={article.id}>
                    <ListRow href={articlesHref(status, page, article.id)} current={article === shown}>
                      <Avatar name={article.author.name} url={article.author.avatarUrl} className="size-10 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-muted">{article.author.name}</span>
                          <span className="shrink-0 text-muted"><When at={article.submittedAt ?? article.updatedAt} /></span>
                        </span>
                        <span className="mt-0.5 block font-semibold wrap-anywhere">{article.title}</span>
                      </span>
                    </ListRow>
                  </li>
                ))}
              </ul>
              <Pager label="Article pages" page={page} pages={pages} href={(n) => articlesHref(status, n)} />
            </>
          }
          detail={<ArticleDetail article={shown} listHref={articlesHref(status, page)} />}
        />
      ) : (
        <Card inset="none"><Nothing>{EMPTY[status]}</Nothing></Card>
      )}
    </AdminPage>
  );
}
