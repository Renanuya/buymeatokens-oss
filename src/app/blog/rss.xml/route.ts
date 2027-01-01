import { categoryOf } from "@/lib/blog";
import { cachedPosts } from "@/lib/blog-cache";
import { appUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function rssDate(date: string): string {
  return new Date(`${date}T09:00:00Z`).toUTCString();
}

export async function GET() {
  const base = appUrl();
  const posts = await cachedPosts();
  const newestPost = posts.reduce((latest, post) => (post.updated > latest ? post.updated : latest), "");
  const lastBuildDate = newestPost ? `    <lastBuildDate>${rssDate(newestPost)}</lastBuildDate>\n` : "";
  const items = posts
    .map((post) => {
      const url = `${base}/blog/${post.slug}`;
      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <description>${escapeXml(post.description)}</description>`,
        `      <category>${escapeXml(categoryOf(post).name)}</category>`,
        `      <pubDate>${rssDate(post.date)}</pubDate>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>buymeatokens blog</title>
    <link>${base}/blog</link>
    <atom:link href="${base}/blog/rss.xml" rel="self" type="application/rss+xml" />
    <description>Practical guides to spending fewer AI tokens and shipping more code.</description>
    <language>en</language>
${lastBuildDate}${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
