import { notFound } from "next/navigation";
import { getPublicArticle } from "@/lib/articles";
import { blogPreviewImage } from "@/lib/blog-preview-image";

export const alt = "An article on buymeatokens";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const article = await getPublicArticle((await params).slug);
  if (!article) notFound();
  return blogPreviewImage({ title: article.title, label: "By a creator", line: `By ${article.author.name}` });
}
