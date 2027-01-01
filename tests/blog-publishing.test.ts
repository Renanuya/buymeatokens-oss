import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/blog/publish/route";
import { GET as rss } from "@/app/blog/rss.xml/route";
import sitemap from "@/app/sitemap";
import { getBundledPublishedPosts, readBundledPosts } from "@/lib/blog";
import * as blogCache from "@/lib/blog-cache";
import { getPublishedPost, getPublishedPosts, REFRESHES } from "@/lib/blog-store";
import { SCHEMA } from "@/lib/db";

const mocks = vi.hoisted(() => ({ db: null as PGlite | null }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load, revalidateTag: refresh }));
vi.mock("@/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[] = []) => {
      let index = 0;
      const result = await mocks.db!.query(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? result.rows.length };
    },
  };
});

const slug = "blog-publishing-integration";
const token = "local-blog-test-token";
const today = new Date().toISOString().slice(0, 10);
const markdown = `---
title: "A new database guide"
description: "A description of the guide."
date: ${today}
category: api-costs
---

## A new guide

Some useful content.`;

function publish(authorization?: string, body = markdown) {
  return POST(new Request("http://localhost/api/blog/publish", {
    method: "POST",
    headers: { ...(authorization ? { Authorization: authorization } : {}), "Content-Type": "application/json" },
    body: JSON.stringify({ slug, markdown: body }),
  }));
}

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA);
  await mocks.db.query(`INSERT INTO blog_posts (slug, title, description, category, body, draft, published_on)
    VALUES ('grok-for-builders', 'Title already edited', 'Description already edited', 'open-source', 'Original edit', false, '2026-12-05')`);
});

afterAll(async () => { await mocks.db?.close(); });
afterEach(() => { vi.unstubAllEnvs(); });

describe("blog RSS feed", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("reports the most recent edit once on the channel, regardless of publication order", async () => {
    const [post] = getBundledPublishedPosts();
    vi.spyOn(blogCache, "cachedPosts").mockResolvedValueOnce([
      { ...post, slug: "newer", date: "2026-03-10", updated: "2026-03-10" },
      { ...post, slug: "older", date: "2026-02-01", updated: "2026-03-12" },
      { ...post, slug: "oldest", date: "2026-01-01", updated: "2026-03-11" },
    ]);

    const xml = await (await rss()).text();
    expect(xml.match(/<lastBuildDate>/g)).toHaveLength(1);
    expect(xml.split("<item>")[0]).toContain("<lastBuildDate>Thu, 12 Mar 2026 09:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("<pubDate>Sun, 01 Feb 2026 09:00:00 GMT</pubDate>");
  });

  it("keeps the channel without a build date when there are no posts", async () => {
    vi.spyOn(blogCache, "cachedPosts").mockResolvedValueOnce([]);
    const xml = await (await rss()).text();
    expect(xml).toContain("<channel>");
    expect(xml).toContain("</channel>");
    expect(xml).not.toContain("<lastBuildDate");
    expect(xml).not.toContain("<item>");
  });
});

describe("database-backed blog", () => {
  it("imports the bundled slugs once under concurrent reads and preserves an existing edit", async () => {
    const [index, edited] = await Promise.all([getPublishedPosts(), getPublishedPost("grok-for-builders")]);
    expect(index.map((post) => post.slug).sort()).toEqual(getBundledPublishedPosts().map((post) => post.slug).sort());
    expect(edited?.title).toBe("Title already edited");
    const importStatus = await mocks.db!.query("SELECT id FROM schema_migrations WHERE id = 'blog-markdown-import-v1'");
    expect(importStatus.rows).toHaveLength(1);
  });

  it("authenticates publication, handles retries, and surfaces direct edits in all live content reads", async () => {
    vi.stubEnv("BLOG_PUBLISH_TOKEN", token);
    expect((await publish()).status).toBe(401);
    expect((await publish("Bearer wrong")).status).toBe(401);
    expect((await publish(`Bearer ${token}`, markdown.replace(today, "2026-02-30"))).status).toBe(400);
    expect(await getPublishedPost(slug)).toBeUndefined();

    const initial = await publish(`Bearer ${token}`);
    expect(initial.status).toBe(201);
    expect(await initial.json()).toEqual({ path: `/blog/${slug}` });
    // The cached pages are refreshed at once, and only when something new was stored.
    expect(refresh.mock.calls).toEqual([["blog", { expire: 0 }]]);
    expect((await publish(`Bearer ${token}`)).status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);

    await mocks.db!.query("UPDATE blog_posts SET title = 'Title updated in Supabase' WHERE slug = $1", [slug]);
    expect((await publish(`Bearer ${token}`)).status).toBe(409);
    expect((await getPublishedPost(slug))?.title).toBe("Title updated in Supabase");
    expect(await (await rss()).text()).toContain("Title updated in Supabase");
    expect((await sitemap()).some((entry) => entry.url.endsWith(`/blog/${slug}`))).toBe(true);

    await mocks.db!.query("UPDATE blog_posts SET draft = true WHERE slug = $1", [slug]);
    expect(await getPublishedPost(slug)).toBeUndefined();
    expect(await (await rss()).text()).not.toContain(slug);
    expect((await sitemap()).some((entry) => entry.url.endsWith(`/blog/${slug}`))).toBe(false);
    await mocks.db!.query("UPDATE blog_posts SET draft = false, published_on = '2999-01-01' WHERE slug = $1", [slug]);
    expect(await getPublishedPost(slug)).toBeUndefined();
  });
});

describe("posts updated after the first import", () => {
  const [refresh2612] = REFRESHES;
  const [untouched, edited, added] = refresh2612.slugs;

  it("replaces only text we shipped, keeps an editor's version, adds new posts and runs once", async () => {
    const db = mocks.db!;
    const oldBody = "The text as it was first shipped";
    const { rows } = await db.query<{ hash: string }>("SELECT md5($1) AS hash", [oldBody]);
    // A database that had the first import, with one post an editor has changed since.
    const reset = async () => {
      await db.query("DELETE FROM schema_migrations WHERE id = $1", [refresh2612.id]);
      await db.query("UPDATE blog_posts SET title = 'Old title', updated_on = NULL, body = $2 WHERE slug = $1", [untouched, oldBody]);
      await db.query("UPDATE blog_posts SET title = 'Edited title', body = 'Edited body' WHERE slug = $1", [edited]);
      await db.query("DELETE FROM blog_posts WHERE slug = $1", [added]);
    };
    await reset();
    // A new server process: nothing remembered from the earlier reads.
    vi.resetModules();
    const fresh = await import("@/lib/blog-store");
    fresh.REFRESHES[0].from.push(rows[0].hash);
    await Promise.all([fresh.getPublishedPosts(), fresh.getPublishedPosts()]);

    const bundled = readBundledPosts();
    const current = await fresh.getPublishedPosts();
    const find = (slug: string) => current.find((post) => post.slug === slug);
    expect(find(untouched)).toEqual(bundled.find((post) => post.slug === untouched));
    expect(find(edited)).toMatchObject({ title: "Edited title", body: "Edited body" });
    expect(find(added)?.body).toBe(bundled.find((post) => post.slug === added)!.body);

    // Later changes in the table stay, also after the next start.
    await db.query("UPDATE blog_posts SET title = 'Changed later' WHERE slug = $1", [untouched]);
    vi.resetModules();
    const next = await import("@/lib/blog-store");
    expect((await next.getPublishedPost(untouched))?.title).toBe("Changed later");
  });

  it("keeps the blog up when an update can't run", async () => {
    vi.resetModules();
    const broken = await import("@/lib/blog-store");
    broken.REFRESHES.push({ id: "blog-refresh-test-broken", slugs: ["not-a-bundled-post"], from: [] });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await broken.getPublishedPosts()).length).toBeGreaterThan(30);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
