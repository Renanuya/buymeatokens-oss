import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestDb } from "./support/test-db";

const mocks = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => mocks.user, requireCreator: async () => mocks.user }));
vi.mock("../src/lib/github", async (original) => ({ ...(await original<typeof import("../src/lib/github")>()), repoStats: async () => ({ stars: 40123 }) }));
vi.mock("next/cache", async (original) => ({ ...(await original<typeof import("next/cache")>()), revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), usePathname: () => "/blog", useRouter: () => ({}) }));

import { openTestDb } from "./support/test-db";
import { decideArticleAction } from "../src/app/admin/articles/actions";
import AdminArticlesPage from "../src/app/admin/articles/page";
import CreatorArticlePage from "../src/app/blog/creators/[slug]/page";
import { autosaveArticleAction, deleteArticleAction, saveArticleAction, takeBackArticleAction } from "../src/app/dashboard/articles/actions";
import ArticlePage from "../src/app/dashboard/articles/[id]/page";
import ArticlesPage from "../src/app/dashboard/articles/page";
import { BlogMarkdown } from "../src/components/blog-markdown";
import { CreatorBadges } from "../src/components/early-supporter-badge";
import { deleteAccount } from "../src/lib/account-deletion";
import { ARTICLE_BODY_MIN, articleError } from "../src/lib/article-rules";
import { ARTICLES_PER_CREATOR, IN_REVIEW_MAX, articleSlug, articlesBy, articlesToReview, createArticle, decideArticle, deleteArticle, getOwnArticle, getPublicArticle, listArticleSlugs, listOwnArticles, listPublicArticles, submitArticle, takeBackArticle, updateArticle } from "../src/lib/articles";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";

const creator = (id: string, n: number) => ({ id, authId: `github:${n}`, login: id, username: id, displayName: id, hiddenAt: null, termsAcceptedAt: 1, termsVersion: TERMS_VERSION, ageConfirmedAt: 1 });
const MAKER = creator("maker", 1);
const ADMIN = creator("boss", 9);
const BODY = "What I learned. ".repeat(80);
const TEXT = { title: "How we got to 40k stars", summary: "Slowly.", body: BODY };

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
  await db.exec(SCHEMA);
  await db.exec(SCHEMA); // every statement must be safe to repeat
});
afterAll(() => db.close());
beforeEach(async () => {
  vi.stubEnv("ADMIN_GITHUB_IDS", "9");
  vi.stubEnv("APP_URL", "https://buymeatokens.test");
  await db.exec("TRUNCATE users CASCADE");
  await query(`INSERT INTO users (id, auth_id, login, username, display_name, project_name, project_url, created_at) VALUES
    ('maker', 'github:1', 'maker', 'maker', 'Maker', 'bigtool', 'https://github.com/maker/bigtool', 1),
    ('other', 'github:2', 'other', 'other', 'Other', NULL, NULL, 1), ('boss', 'github:9', 'boss', 'boss', 'Boss', NULL, NULL, 1)`);
  mocks.user = MAKER;
});
afterEach(() => vi.unstubAllEnvs());

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const params = <T,>(value: T) => Promise.resolve(value);
async function sent(text = TEXT, userId = "maker"): Promise<string> {
  const id = (await createArticle(userId, text, 1000))!;
  expect(await submitArticle(userId, id, 2000)).toBe("sent");
  return id;
}
async function published(text = TEXT, userId = "maker") {
  const id = await sent(text, userId);
  expect(await decideArticle("boss", id, "publish", "", 1000, 3000)).toBe(true);
  return (await getOwnArticle(userId, id))!;
}

describe("an article's way to the site", () => {
  it("is public, with the badge, only after an admin publishes it", async () => {
    const id = await sent();
    expect(await articlesToReview()).toBe(1);
    expect((await listPublicArticles()).articles).toEqual([]);
    expect(await articlesBy("maker")).toEqual([]);

    expect(await decideArticle("boss", id, "publish", "", 1000, 3000)).toBe(true);
    const [article] = (await listPublicArticles()).articles;
    expect(article).toMatchObject({ title: TEXT.title, publishedAt: 3000, author: { username: "maker", projectName: "bigtool" } });
    expect(article.slug).toMatch(/^how-we-got-to-40k-stars-[a-z0-9]+$/);
    expect(await articlesBy("maker")).toHaveLength(1);
    expect(await listArticleSlugs()).toEqual([{ slug: article.slug, publishedAt: 3000 }]);
    const log = await query("SELECT user_id, admin_id, action, reason FROM admin_actions");
    expect(log.rows).toEqual([{ user_id: "maker", admin_id: "boss", action: "publish_article", reason: TEXT.title }]);
  });

  it("can't be edited while it is in review or published", async () => {
    const id = await sent();
    expect(await updateArticle("maker", id, { ...TEXT, body: "spam" })).toBe(false);
    await decideArticle("boss", id, "publish", "", 1000, 3000);
    expect(await updateArticle("maker", id, { ...TEXT, body: "spam" })).toBe(false);
    expect((await getOwnArticle("maker", id))!.body).toBe(BODY);
  });

  it("isn't published when the author changed it after the admin opened it, or twice", async () => {
    const id = await sent();
    await takeBackArticle("maker", id, 2500);
    await updateArticle("maker", id, { ...TEXT, body: "something else" }, 2600);
    await submitArticle("maker", id, 2700);
    expect(await decideArticle("boss", id, "publish", "", 1000)).toBe(false);
    const results = await Promise.all([1, 2].map(() => decideArticle("boss", id, "publish", "", 2600)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await query("SELECT 1 FROM admin_actions")).rows).toHaveLength(1);
  });

  it("keeps its address and first date when it is edited and published again", async () => {
    const first = await published();
    expect(await takeBackArticle("maker", first.id, 4000)).toBe(true);
    expect(await getPublicArticle(first.slug!)).toBeNull();
    expect(await articlesBy("maker")).toEqual([]);
    await updateArticle("maker", first.id, { ...TEXT, title: "A new title" }, 5000);
    await submitArticle("maker", first.id, 5001);
    await decideArticle("boss", first.id, "publish", "", 5000, 6000);
    expect(await getPublicArticle(first.slug!)).toMatchObject({ title: "A new title", publishedAt: 3000 });
  });

  it("goes back to its author with a note, which is gone once it is sent again", async () => {
    const id = await sent();
    await decideArticle("boss", id, "return", "Add an ending.", 1000);
    expect(await getOwnArticle("maker", id)).toMatchObject({ status: "returned", note: "Add an ending." });
    await submitArticle("maker", id);
    expect(await getOwnArticle("maker", id)).toMatchObject({ status: "in_review", note: "" });
  });

  it("disappears with a hidden page and with a deleted account", async () => {
    const { slug } = await published();
    await query("UPDATE users SET hidden_at = 1 WHERE id = 'maker'");
    expect(await getPublicArticle(slug!)).toBeNull();
    expect((await listPublicArticles()).articles).toEqual([]);
    expect(await listArticleSlugs()).toEqual([]);
    await deleteAccount("maker", "self_service");
    expect((await query("SELECT 1 FROM creator_articles")).rows).toEqual([]);
  });

  it("leaves out development accounts where that login is off", async () => {
    const { slug } = await published();
    await query("UPDATE users SET auth_id = 'dev:maker' WHERE id = 'maker'");
    expect(await getPublicArticle(slug!)).toBeNull();
  });

  it("limits what one creator can store and queue", async () => {
    for (let i = 0; i < IN_REVIEW_MAX; i++) await sent();
    const extra = (await createArticle("maker", TEXT))!;
    expect(await submitArticle("maker", extra)).toBe("full");
    for (let i = IN_REVIEW_MAX + 1; i < ARTICLES_PER_CREATOR; i++) await createArticle("maker", TEXT);
    expect(await createArticle("maker", TEXT)).toBeNull();
    expect(await createArticle("other", TEXT)).not.toBeNull();
  });

  it("makes an address from any title", () => {
    expect(articleSlug("Yazılım nasıl ölçeklenir?")).toMatch(/^yazilim-nasil-olceklenir-[a-z0-9]+$/);
    for (const title of ["私の経験", "!!!", "-", "x".repeat(100)]) expect(articleSlug(title)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(articleSlug("Same")).not.toBe(articleSlug("Same"));
  });
});

describe("the author's actions", () => {
  it("never touch someone else's article", async () => {
    const id = (await createArticle("other", TEXT))!;
    expect((await saveArticleAction({}, form({ id, ...TEXT, title: "Mine now" }))).error).toBeTruthy();
    expect((await takeBackArticleAction({}, form({ id }))).error).toBeTruthy();
    await expect(deleteArticleAction({}, form({ id }))).rejects.toThrow("NEXT_REDIRECT");
    expect(await getOwnArticle("other", id)).toMatchObject({ title: TEXT.title });
    await expect(ArticlePage({ params: params({ id }), searchParams: params({}) })).rejects.toThrow("404");
  });

  it("save a draft with only a title, and ask for the rest when it is sent", async () => {
    await expect(saveArticleAction({}, form({ title: " A  title ", intent: "save" }))).rejects.toThrow("NEXT_REDIRECT");
    const [draft] = await listOwnArticles("maker");
    expect(draft).toMatchObject({ title: "A title", status: "draft" });
    expect((await saveArticleAction({}, form({ id: draft.id, title: "A title", intent: "send" }))).error).toContain("summary");
    expect((await saveArticleAction({}, form({ id: draft.id, title: "A title", summary: "S", body: "short", intent: "send" }))).error).toContain("1,000");
    await expect(saveArticleAction({}, form({ id: draft.id, ...TEXT, intent: "send" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(await getOwnArticle("maker", draft.id)).toMatchObject({ status: "in_review", summary: "Slowly." });
  });

  it("save what is being written, unfinished too, and make one draft of it however often it is sent", async () => {
    const id = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";
    const write = (body: string, more = {}) => autosaveArticleAction({ id, isNew: true, title: "", summary: "", body, ...more });
    expect(await Promise.all([write("First"), write("First")])).toEqual([{}, {}]);
    expect(await write("First words")).toEqual({});
    expect(await listOwnArticles("maker")).toMatchObject([{ id, title: "", body: "First words", status: "draft" }]);
    expect(renderToStaticMarkup(await ArticlesPage({ searchParams: params({}) }))).toContain("Untitled");
    // The button, before the page took the draft's address.
    await expect(saveArticleAction({}, form({ newId: id, ...TEXT, intent: "send" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(await listOwnArticles("maker")).toMatchObject([{ id, status: "in_review" }]);
    // Another tab that is still open can't change what is in review.
    expect((await write("Late")).error).toContain("can't be edited");
    expect((await getOwnArticle("maker", id))?.body).toBe(TEXT.body.trim());
  });

  it("don't save over someone else's article or bring a deleted one back", async () => {
    const theirs = (await createArticle("other", TEXT))!;
    for (const isNew of [true, false]) expect((await autosaveArticleAction({ id: theirs, isNew, ...TEXT, title: "Mine now" })).error).toBeTruthy();
    expect(await getOwnArticle("other", theirs)).toMatchObject({ title: TEXT.title });
    const mine = (await createArticle("maker", TEXT))!;
    await deleteArticle("maker", mine);
    expect((await autosaveArticleAction({ id: mine, isNew: false, ...TEXT })).error).toBeTruthy();
    expect((await autosaveArticleAction({ id: "nope", isNew: true, ...TEXT })).error).toBeTruthy();
    expect(await listOwnArticles("maker")).toEqual([]);
  });

  it("keep the author on the page when they were logged out", async () => {
    mocks.user = null;
    expect((await autosaveArticleAction({ id: "x", isNew: false, ...TEXT })).error).toContain("logged out");
  });

  it("wait for the current Terms", async () => {
    mocks.user = { ...MAKER, termsVersion: "old" };
    expect((await saveArticleAction({}, form(TEXT))).error).toContain("Terms");
    expect(await listOwnArticles("maker")).toEqual([]);
  });

  it("refuse text that can't be stored or is too long", () => {
    expect(articleError({ ...TEXT, body: "a\0b" }, false)).toBeTruthy();
    expect(articleError({ ...TEXT, title: "x".repeat(101) }, false)).toBeTruthy();
    expect(articleError({ ...TEXT, body: "x".repeat(ARTICLE_BODY_MIN) }, true)).toBeNull();
  });
});

describe("the admin's decision", () => {
  it("is only for admins", async () => {
    const id = await sent();
    await expect(decideArticleAction({}, form({ id, decision: "publish", version: "1000" }))).rejects.toThrow("404");
    await expect(AdminArticlesPage({ searchParams: params({}) })).rejects.toThrow("404");
    expect((await getOwnArticle("maker", id))!.status).toBe("in_review");
  });

  it("needs a note to send an article back or take it down", async () => {
    mocks.user = ADMIN;
    const id = await sent();
    expect((await decideArticleAction({}, form({ id, decision: "return", version: "1000" }))).error).toContain("note");
    expect(await decideArticleAction({}, form({ id, decision: "publish", version: "1000" }))).toEqual({});
    expect(await decideArticleAction({}, form({ id, decision: "take_down", note: "Copied.", version: "1000" }))).toEqual({});
    expect(await getOwnArticle("maker", id)).toMatchObject({ status: "returned", note: "Copied." });
    expect((await decideArticleAction({}, form({ id, decision: "constructor", version: "1000" }))).error).toBeTruthy();
  });

  it("shows what waits, and never a draft", async () => {
    mocks.user = ADMIN;
    await sent();
    await createArticle("other", { ...TEXT, title: "A private draft" });
    const html = renderToStaticMarkup(await AdminArticlesPage({ searchParams: params({}) }));
    expect(html).toContain(TEXT.title);
    expect(html).toContain("To review (1)");
    for (const status of ["in_review", "published", "returned", "draft"]) {
      expect(renderToStaticMarkup(await AdminArticlesPage({ searchParams: params({ status }) }))).not.toContain("A private draft");
    }
  });
});

describe("what readers see", () => {
  it("names the author with their project, its stars and the badge", async () => {
    const { slug } = await published();
    const html = renderToStaticMarkup(await CreatorArticlePage({ params: params({ slug: slug! }) }));
    for (const text of [TEXT.title, "Maker", "Builds bigtool", "40,123 stars on GitHub", "Writer", 'href="/maker"']) expect(html).toContain(text);
    await expect(CreatorArticlePage({ params: params({ slug: "nothing-here" }) })).rejects.toThrow("404");
  });

  it("renders no HTML, pictures or scripts, and passes no ranking to links", () => {
    const html = renderToStaticMarkup(<BlogMarkdown byCreator>{"<script>x()</script>\n\n![pic](https://e.test/a.png) [out](https://e.test) [in](/logout) [bad](javascript:alert(1))"}</BlogMarkdown>);
    expect(html).not.toMatch(/<script|<img|javascript:/);
    expect(html.match(/<a [^>]*rel="nofollow ugc noopener noreferrer"/g)).toHaveLength(2);
    expect(renderToStaticMarkup(<BlogMarkdown>{"[out](https://e.test)"}</BlogMarkdown>)).not.toContain("nofollow");
  });

  it("shows the badge only to those who earned it", () => {
    const badges = (writer: boolean) => renderToStaticMarkup(<CreatorBadges lifetimeFreeAt={null} contributor={false} writer={writer} />);
    expect(badges(true)).toContain("Writer");
    expect(badges(false)).toBe("");
  });
});
