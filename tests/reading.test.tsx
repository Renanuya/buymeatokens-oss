import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Post } from "../src/lib/blog";
import { visibleText } from "./visible-text";

const store = vi.hoisted(() => ({ posts: [] as unknown[] }));
vi.mock("../src/app/dashboard/badge-actions", () => ({ trackBadgeCopy: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/blog", notFound: () => { throw new Error("not found"); } }));
vi.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load }));
vi.mock("../src/lib/blog-store", () => ({
  getPublishedPosts: async () => store.posts,
  getPublishedPost: async (slug: string) => (store.posts as Post[]).find((post) => post.slug === slug) ?? null,
}));

import AboutPage from "../src/app/about/page";
import BlogPostPage, { generateMetadata as postMetadata } from "../src/app/blog/[slug]/page";
import BlogIndexPage, { metadata as blogMetadata } from "../src/app/blog/page";
import { BlogMarkdown } from "../src/components/blog-markdown";
import { CATEGORIES, parsePost } from "../src/lib/blog";
import { USDC_PAUSED_REASON } from "../src/lib/usdc-status";

const css = readFileSync("src/app/globals.css", "utf8");
const html = renderToStaticMarkup;
const post = (slug: string, category: string, extra = "") =>
  parsePost(slug, `---\ntitle: Title of ${slug}\ndescription: b\ndate: 2026-11-24\ncategory: ${category}\n${extra}---\nHello`);

describe("the blog's list", () => {
  it("says how many guides a category has, without a number that reads like a page counter", async () => {
    store.posts = [post("a", CATEGORIES[0].slug), post("b", CATEGORIES[1].slug), post("c", CATEGORIES[1].slug)];
    const page = html(await BlogIndexPage());
    const labels = [...page.matchAll(/<p class="eyebrow">([^<]*)<\/p><h2 [^>]*id=/g)].map((match) => match[1]);
    expect(labels).toEqual(["1 guide", "2 guides"]);
  });
});

describe("a post's metadata", () => {
  it("points feed readers to the same feed as the blog's list, and keeps the post's own address", async () => {
    store.posts = [post("a", CATEGORIES[0].slug)];
    const { alternates } = await postMetadata({ params: Promise.resolve({ slug: "a" }) });
    expect(alternates?.canonical).toBe("/blog/a");
    expect(alternates?.types).toEqual({ "application/rss+xml": [{ url: "/blog/rss.xml", title: "buymeatokens blog" }] });
    expect(alternates?.types).toEqual(blogMetadata.alternates?.types);
  });
});

describe("the line under a post's title", () => {
  const line = async (extra?: string) => {
    store.posts = [post("a", CATEGORIES[0].slug, extra)];
    const page = html(await BlogPostPage({ params: Promise.resolve({ slug: "a" }) }));
    return /<p class="-ml-7[\s\S]*?<\/p>/.exec(page)![0];
  };

  it("keeps each dot with the fact after it, so none is left at the end of a line", async () => {
    expect(visibleText(await line())).toBe("By the buymeatokens team·November 24, 2026·1 min read");
    const updated = await line("updated: 2026-12-01\n");
    expect(visibleText(updated)).toBe("By the buymeatokens team·November 24, 2026·Updated December 1, 2026·1 min read");
    expect(updated.match(/<span class="relative pl-7"><span aria-hidden="true"[^>]*>·<\/span>[^<]*(<time|\d)/g)).toHaveLength(3);
  });
});

describe("a post's text", () => {
  it("has a copy button outside the scrolling part of each code block", () => {
    const page = html(<BlogMarkdown>{"```md\n[![Buy me AI tokens](a)](b)\n```\n\nAnd `inline`.\n\n```\nx\n```"}</BlogMarkdown>);
    expect(page.match(/aria-label="Copy code"/g)).toHaveLength(2);
    expect(page).toMatch(/<div class="blog-code"><pre>(?:(?!<\/pre>)[\s\S])*<\/pre><span/);
  });

  it("copies the code without the line break at its end", () => {
    const rendered = BlogMarkdown({ children: "" }).props.children.props.components.pre({ children: <code>{"a\nb\n"}</code> });
    expect(rendered.props.children[1].props.children.props.value).toBe("a\nb");
  });

  it("wraps a table's headers on a phone, so the prices fit", () => {
    const phone = css.slice(css.indexOf(".blog-table tr + tr td")).match(/@media \(max-width: 640px\) \{([\s\S]*?)\n\}/)![1];
    expect(phone).toMatch(/\.blog-table th \{ white-space: normal; \}/);
  });

  it("shows inline code on its own background inside a quote", () => {
    const background = (selector: string) => css.split(`\n${selector} {`)[1].match(/background: ([^;]+);/)![1];
    expect(background(".blog-prose blockquote code")).not.toBe(background(".blog-prose blockquote"));
  });
});

describe("the About page", () => {
  const page = html(<AboutPage />);

  it("doesn't show the paused payment method like the working ones", () => {
    const card = (name: string) => page.split(new RegExp(`<h3 [^>]*>${name}</h3>`))[1].split("</div>")[0];
    expect(card("Stripe")).toContain("text-accent-text");
    expect(visibleText(card("Stripe"))).toMatch(/^Direct to your Stripe account Connect|^Direct to your Stripe accountConnect/);
    expect(card("USDC on Base")).not.toContain("text-accent-text");
    expect(visibleText(card("USDC on Base"))).toBe(`Inactive for now${USDC_PAUSED_REASON}`);
  });

  it("keeps the addresses other pages link to", () => {
    for (const id of ["payments", "pricing", "lifetime-free", "project"]) expect(page).toContain(`<section id="${id}"`);
  });
});

describe("printing", () => {
  it("uses the light theme, also when the dark one was picked", () => {
    const print = css.slice(css.indexOf("@media print"));
    // As specific as theme.css's html[data-theme="dark"], and later in the built file.
    expect(print).toMatch(/html\[data-theme\][^{]*\{ color-scheme: light;/);
    expect(css.indexOf('@import "./theme.css"')).toBeLessThan(css.indexOf("@media print"));
  });
});
