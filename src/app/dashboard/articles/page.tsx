import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { Message } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listOwnArticles } from "@/lib/articles";
import { first, formatDate } from "@/lib/format";
import { requireCreator } from "@/lib/session";
import { SettingRow } from "../account/settings-rows";
import { ArticleStatus } from "./article-status";

export const metadata: Metadata = { title: "Articles" };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCreator();
  const [articles, params] = await Promise.all([listOwnArticles(user.id), searchParams]);
  const writer = articles.some((article) => article.status === "published");
  return (
    <div className="mx-auto max-w-2xl">
      {first(params.sent) === "1" && (
        <Message tone="success" role="status" className="mb-6">Sent. We read every article before it goes online, and you&apos;ll see the answer here.</Message>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="font-display text-title font-semibold leading-tight tracking-heading">Articles</h1>
        {articles.length > 0 && <Button look="primary" size="sm" href="/dashboard/articles/new">Write an article</Button>}
      </div>
      <p className="mt-1 text-lead text-muted">
        Share what you learned building your project.{" "}
        {writer ? "The Writer badge is on your page." : "Your first published article earns you the Writer badge."}
      </p>
      {articles.length === 0 ? (
        <EmptyState title="Write your first article" hint="A decision that paid off, a mistake that cost you a week, how you got your first users.">
          <Button look="primary" size="md" href="/dashboard/articles/new">Write an article</Button>
        </EmptyState>
      ) : (
        <Card inset="none" className="mt-6 divide-y divide-line">
          {articles.map((article) => {
            const editable = article.status === "draft" || article.status === "returned";
            return (
              <SettingRow
                key={article.id}
                heading="h2"
                title={article.title}
                status={<ArticleStatus status={article.status} />}
                line={article.status === "published" ? `Published ${formatDate(article.publishedAt!)}` : `Edited ${formatDate(article.updatedAt)}`}
                control={
                  <Button look="secondary" size="xs" href={`/dashboard/articles/${article.id}`} aria-label={`${editable ? "Edit" : "Open"}: ${article.title}`}>
                    {editable ? "Edit" : "Open"}
                  </Button>
                }
              />
            );
          })}
        </Card>
      )}
    </div>
  );
}
