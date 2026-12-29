import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Avatar } from "@/components/avatar";
import { BlogMarkdown } from "@/components/blog-markdown";
import { WriterBadge } from "@/components/early-supporter-badge";
import { SolidGlyph } from "@/components/glyph";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { getPublicArticle } from "@/lib/articles";
import { readingMinutes } from "@/lib/blog";
import { appUrl } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { repoStats } from "@/lib/github";
import { githubRepo } from "@/lib/profile";
import { NOT_FOUND_METADATA, jsonLdScript } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

const loadArticle = cache(getPublicArticle);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await loadArticle((await params).slug);
  if (!article) return NOT_FOUND_METADATA;
  const { title, summary: description, author } = article;
  const url = `/blog/creators/${article.slug}`;
  return {
    title: { absolute: title },
    description,
    authors: [{ name: author.name, url: `/${author.username}` }],
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: "buymeatokens", url, title, description, publishedTime: new Date(article.publishedAt).toISOString() },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CreatorArticlePage({ params }: Props) {
  const article = await loadArticle((await params).slug);
  if (!article) notFound();
  const { author } = article;
  const repo = author.projectUrl ? githubRepo(author.projectUrl) : null;
  const stats = repo ? await repoStats(repo).catch(() => null) : null;
  const base = appUrl();
  const url = `${base}/blog/creators/${article.slug}`;
  const published = new Date(article.publishedAt).toISOString();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.summary,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: `${url}/opengraph-image`,
    datePublished: published,
    author: { "@type": "Person", name: author.name, url: `${base}/${author.username}` },
    publisher: { "@type": "Organization", "@id": `${base}/#organization`, name: "buymeatokens", url: base },
  };
  return (
    <>
      <SiteHeader />
      <main className="wrap py-12 md:py-20">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
            <li><TextLink look="quiet" href="/blog">Blog</TextLink></li>
            <li aria-hidden>/</li>
            <li><TextLink look="quiet" href="/blog/creators">Articles by creators</TextLink></li>
          </ol>
        </nav>
        <article className="mt-8 md:mt-12">
          <header className="max-w-4xl">
            <h1 className="display text-heading wrap-anywhere">{article.title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted wrap-anywhere md:text-xl">{article.summary}</p>
            <div className="mt-8 flex items-center gap-4">
              <Avatar name={author.name} url={author.avatarUrl} className="size-14 text-lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <TextLink look="inline" href={`/${author.username}`} className="wrap-anywhere">{author.name}</TextLink>
                  <WriterBadge show />
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  {author.projectName && <span className="wrap-anywhere">Builds {author.projectName}</span>}
                  {stats && stats.stars > 0 && (
                    <span className="inline-flex items-center gap-1.5"><SolidGlyph name="star" className="size-3.5" />{stats.stars.toLocaleString("en-US")} stars on GitHub</span>
                  )}
                </p>
              </div>
            </div>
          </header>
          <div className="mt-10 border-t border-line pt-10 md:mt-14">
            <div className="max-w-[720px]">
              <p className="mb-8 text-sm text-muted"><time dateTime={published}>{formatDate(article.publishedAt)}</time> · {readingMinutes(article.body)} min read</p>
              <div className="wrap-anywhere"><BlogMarkdown byCreator>{article.body}</BlogMarkdown></div>
              <Card as="section" inset="standard" className="mt-14 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar name={author.name} url={author.avatarUrl} className="size-11 text-sm" />
                  <div className="min-w-0">
                    <h2 className="font-semibold wrap-anywhere">Written by {author.name}</h2>
                    <p className="mt-0.5 text-sm text-muted wrap-anywhere">Did it help? You can buy them AI tokens{author.projectName ? ` for ${author.projectName}` : ""}.</p>
                  </div>
                </div>
                <Button look="primary" size="md" href={`/${author.username}`} className="self-start whitespace-nowrap sm:self-auto">Visit their page</Button>
              </Card>
            </div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
