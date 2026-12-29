import type { Metadata } from "next";
import Link from "next/link";
import { WriterBadge } from "@/components/early-supporter-badge";
import { EmptyState } from "@/components/empty-state";
import { Message } from "@/components/form-message";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listOwnArticles } from "@/lib/articles";
import { first, formatDate } from "@/lib/format";
import { requireCreator } from "@/lib/session";
import { ArticleStatus } from "./article-status";

export const metadata: Metadata = { title: "Articles" };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCreator();
  const [articles, params] = await Promise.all([listOwnArticles(user.id), searchParams]);
  const writer = articles.some((article) => article.status === "published");
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <PageTitle title="Articles">
          Share what you learned building your project. Your first published article earns you the Writer badge.
        </PageTitle>
        {articles.length > 0 && <Button look="primary" size="md" href="/dashboard/articles/new" className="self-start whitespace-nowrap sm:self-auto">Write an article</Button>}
      </div>
      {first(params.sent) === "1" && (
        <Message tone="success" role="status">Sent. We read every article before it goes online, and you&apos;ll see the answer here.</Message>
      )}
      {writer && <WriterBadge show />}
      {articles.length === 0 ? (
        <EmptyState title="Write your first article" hint="A decision that paid off, a mistake that cost you a week, how you got your first users.">
          <Button look="primary" size="md" href="/dashboard/articles/new">Write an article</Button>
        </EmptyState>
      ) : (
        <Card inset="none" className="overflow-hidden">
          <ul className="divide-y divide-line">
            {articles.map((article) => (
              <li key={article.id}>
                <Link
                  href={`/dashboard/articles/${article.id}`}
                  className="flex flex-col gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:flex-row sm:items-center sm:px-6"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-anywhere">{article.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {article.status === "published" ? `Published ${formatDate(article.publishedAt!)}` : `Edited ${formatDate(article.updatedAt)}`}
                    </span>
                  </span>
                  <ArticleStatus status={article.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
