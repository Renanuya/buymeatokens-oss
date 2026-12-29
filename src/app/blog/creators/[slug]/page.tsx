import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Avatar } from "@/components/avatar";
import { DottedLine, PostBody, PostHeader } from "@/components/blog-parts";
import { BlogMarkdown } from "@/components/blog-markdown";
import { WriterBadge } from "@/components/early-supporter-badge";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { getPublicArticle } from "@/lib/articles";
import { extractHeadings, readingMinutes } from "@/lib/blog";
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
        <article>
          <PostHeader
            section={{ href: "/blog/creators", name: "Articles by creators" }}
            title={article.title}
            description={article.summary}
            facts={[
              <>By <TextLink look="inline" href={`/${author.username}`} className="wrap-anywhere">{author.name}</TextLink></>,
              <time key="date" dateTime={published}>{formatDate(article.publishedAt)}</time>,
              `${readingMinutes(article.body)} min read`,
            ]}
          />
          <PostBody headings={extractHeadings(article.body)}>
            <BlogMarkdown byCreator>{article.body}</BlogMarkdown>
            <Card as="section" inset="standard" aria-label="About the author" className="mt-16 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <Avatar name={author.name} url={author.avatarUrl} className="size-12" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <h2 className="font-semibold wrap-anywhere">{author.name}</h2>
                    <WriterBadge show />
                  </div>
                  <DottedLine
                    className="mt-1 text-sm text-muted wrap-anywhere"
                    items={[
                      author.projectName ? `Builds ${author.projectName}` : "Creator on buymeatokens",
                      ...(stats && stats.stars > 0 ? [`${stats.stars.toLocaleString("en-US")} stars on GitHub`] : []),
                    ]}
                  />
                </div>
              </div>
              <Button look="primary" size="md" href={`/${author.username}`} className="self-start whitespace-nowrap sm:self-auto">Buy them tokens</Button>
            </Card>
          </PostBody>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
