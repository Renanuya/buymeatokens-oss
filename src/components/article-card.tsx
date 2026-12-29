import Link from "next/link";
import { readingMinutes } from "@/lib/blog";
import type { PublicArticle } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { Avatar } from "./avatar";

/** A creator's article in a list, with who wrote it. */
export function ArticleCard({ article }: { article: PublicArticle }) {
  const { author } = article;
  return (
    <Link href={`/blog/creators/${article.slug}`} className="card group flex h-full flex-col p-6 transition hover:border-ink/25 sm:p-7">
      <h3 className="font-display text-xl font-semibold leading-snug tracking-heading wrap-anywhere group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
        {article.title}
      </h3>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted wrap-anywhere">{article.summary}</p>
      <div className="mt-5 flex items-center gap-3">
        <Avatar name={author.name} url={author.avatarUrl} className="size-10 text-sm" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-semibold">{author.name}</p>
          <p className="text-muted wrap-anywhere">
            {author.projectName ? `${author.projectName} · ` : ""}<time dateTime={new Date(article.publishedAt).toISOString()}>{formatDate(article.publishedAt)}</time> · {readingMinutes(article.body)} min read
          </p>
        </div>
      </div>
    </Link>
  );
}
