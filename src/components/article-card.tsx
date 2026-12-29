import type { PublicArticle } from "@/lib/articles";
import { readingMinutes } from "@/lib/blog";
import { formatDate } from "@/lib/format";
import { PostCard } from "./blog-parts";

/** A creator's article in a list: the blog's own card, with who wrote it. */
export function ArticleCard({ article }: { article: PublicArticle }) {
  return (
    <PostCard href={`/blog/creators/${article.slug}`} title={article.title} description={article.summary}>
      {article.author.name} · <time dateTime={new Date(article.publishedAt).toISOString()}>{formatDate(article.publishedAt)}</time> · {readingMinutes(article.body)} min read
    </PostCard>
  );
}
