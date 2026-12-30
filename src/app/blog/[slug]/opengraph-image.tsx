import { notFound } from "next/navigation";
import { categoryOf } from "@/lib/blog";
import { cachedPost } from "@/lib/blog-cache";
import { blogPreviewImage } from "@/lib/blog-preview-image";

export const alt = "buymeatokens blog";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Built on the first visit, then kept until a post is published or five minutes pass.
export const revalidate = 300;
export const generateStaticParams = () => [];

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = await cachedPost((await params).slug);
  if (!post) notFound();
  return blogPreviewImage({ title: post.title, label: categoryOf(post).name, line: `${post.readingMinutes} min read` });
}
