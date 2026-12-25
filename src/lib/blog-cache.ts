import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { Post } from "./blog";
import { getPublishedPosts } from "./blog-store";

/** Everything made from posts carries this tag. The publish route refreshes it. */
export const BLOG_TAG = "blog";

/** Every published post, from the cache. An edit in the Table Editor, and a post dated for today, show within 5 minutes. */
export const cachedPosts = cache(unstable_cache((): Promise<Post[]> => getPublishedPosts(), ["blog-posts"], { tags: [BLOG_TAG], revalidate: 300 }));

export async function cachedPost(slug: string): Promise<Post | undefined> {
  return (await cachedPosts()).find((post) => post.slug === slug);
}
