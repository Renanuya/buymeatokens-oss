import type { Metadata } from "next";
import { ArticleCard } from "@/components/article-card";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { listPublicArticles } from "@/lib/articles";
import { first } from "@/lib/format";

export const dynamic = "force-dynamic";

const TITLE = "Articles by creators";
const DESCRIPTION = "Developers on buymeatokens write about what they learned building their projects.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/blog/creators" },
  openGraph: { type: "website", siteName: "buymeatokens", url: "/blog/creators", title: TITLE, description: DESCRIPTION, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "buymeatokens" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/twitter-image"] },
};

const pageHref = (page: number) => (page > 1 ? `/blog/creators?page=${page}` : "/blog/creators");

export default async function CreatorArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { articles, page, pages } = await listPublicArticles(Number(first((await searchParams).page) ?? 1));
  return (
    <>
      <SiteHeader />
      <main className="wrap py-12 md:py-20">
        <TextLink look="quiet" href="/blog">Blog</TextLink>
        <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <PageTitle title={TITLE}>{DESCRIPTION} Every author has the Writer badge on their page.</PageTitle>
          {articles.length > 0 && <Button look="primary" size="md" href="/dashboard/articles" className="self-start whitespace-nowrap md:self-auto">Write an article</Button>}
        </div>
        {articles.length === 0 ? (
          <EmptyState title="No articles yet" hint="Be the first to share what you learned.">
            <Button look="primary" size="md" href="/dashboard/articles">Write an article</Button>
          </EmptyState>
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {articles.map((article) => <li key={article.id} className="min-w-0"><ArticleCard article={article} /></li>)}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label="Article pages" className="mt-8 flex items-center justify-between gap-4 text-sm">
            {page > 1 ? <Button look="secondary" size="sm" href={pageHref(page - 1)}>Newer</Button> : <span />}
            <span className="text-muted">{page} / {pages}</span>
            {page < pages ? <Button look="secondary" size="sm" href={pageHref(page + 1)}>Older</Button> : <span />}
          </nav>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
