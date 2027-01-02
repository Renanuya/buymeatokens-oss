import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));
vi.mock("../src/lib/ops", () => ({ reportError: vi.fn(), recordOpsEvent: vi.fn() }));

import { BATCH_MS, SETTLE_MS, processArticleNotices } from "../src/lib/article-notices";
import { createArticle, submitArticle, takeBackArticle } from "../src/lib/articles";
import { SCHEMA, query } from "../src/lib/db";
import { DISCORD_ARTICLES_FORUM_ID } from "../src/lib/discord-roles";
import { recordOpsEvent } from "../src/lib/ops";
import { openTestDb, type TestDb } from "./support/test-db";

let now = 0;
let db: TestDb;
let mails: { to: string; subject: string; text: string; html: string }[] = [];
let posts: { url: string; token: string; text: string; body: { name: string; message: { allowed_mentions: unknown } } }[] = [];
let discordStatus = 200;
let mailStatus = 200;

const account = (id: string, githubId: number, email: string | null = `${id}@example.dev`) =>
  query("INSERT INTO users (id, auth_id, login, username, display_name, email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [id, `github:${githubId}`, id, id, id, email, now]);
async function send(author: string, title: string) {
  const id = (await createArticle(author, { title, summary: "s", body: "b" }, now))!;
  expect(await submitArticle(author, id, now)).toBe("sent");
  return id;
}
const tick = async (ms = SETTLE_MS) => {
  now += ms;
  return processArticleNotices();
};

beforeAll(async () => {
  db = await openTestDb();
  await db.exec(SCHEMA);
  await db.exec(SCHEMA);
});
afterAll(() => db.close());
beforeEach(async () => {
  now = 1_800_000_000_000;
  mails = [];
  posts = [];
  discordStatus = mailStatus = 200;
  vi.mocked(recordOpsEvent).mockClear();
  vi.stubEnv("EMAIL_LIVE_ENABLED", "true");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("DISCORD_BOT_TOKEN", "bot-test");
  vi.stubEnv("ADMIN_GITHUB_IDS", "1, 2,3");
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (new URL(url).host === "discord.com") {
      posts.push({ url, token: new Headers(init.headers).get("authorization")!, text: JSON.stringify(body), body });
      return Response.json({}, { status: discordStatus });
    }
    mails.push({ ...body, to: body.to[0] });
    return Response.json({ id: "mail" }, { status: mailStatus });
  }));
  await query("DELETE FROM users");
  await query("DELETE FROM article_review_posts");
  await account("ali", 1);
  await account("emo", 2);
  await account("nomail", 3, null);
  await account("lena", 9);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("articles waiting for review", () => {
  it("are told to every admin by email and to the team's forum, once", async () => {
    await send("lena", "My <b>title</b>");
    await tick(0);
    expect([mails, posts]).toEqual([[], []]);
    await tick();
    await tick(BATCH_MS);
    expect(mails.map((m) => m.to)).toEqual(["ali@example.dev", "emo@example.dev"]);
    expect(mails[0].text).toContain("/admin/articles");
    expect(mails[0].html).toContain("My &lt;b&gt;title&lt;/b&gt;");
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ url: `https://discord.com/api/v10/channels/${DISCORD_ARTICLES_FORUM_ID}/threads`, token: "Bot bot-test" });
    expect(posts[0].body.message.allowed_mentions).toEqual({ parse: [] });
    expect(posts[0].text).toContain("lena");
    expect(posts[0].text).not.toContain("title");
  });

  it("wait ten minutes, then share an email and get a post each", async () => {
    await send("lena", "One");
    await tick();
    await send("lena", "Two");
    now += 1000;
    await send("ali", "Three");
    await tick();
    expect(posts).toHaveLength(1);
    await tick(BATCH_MS);
    expect(posts.map((p) => p.body.name)).toEqual(["Article by lena", "Article by lena", "Article by ali"]);
    expect(mails).toHaveLength(4);
    expect(mails[2].subject).toBe("2 articles are waiting for review");
    expect(mails[2].text).not.toContain("One");
  });

  it("aren't announced once taken back, and are again when sent again", async () => {
    const id = await send("lena", "One");
    await takeBackArticle("lena", id, now);
    await tick();
    expect(mails).toEqual([]);
    await submitArticle("lena", id, now);
    await tick();
    await takeBackArticle("lena", id, now);
    await submitArticle("lena", id, now);
    await tick(BATCH_MS);
    expect(posts).toHaveLength(2);
  });

  it("are sent once when two workers overlap", async () => {
    await send("lena", "One");
    now += SETTLE_MS;
    await Promise.all([processArticleNotices(), processArticleNotices()]);
    expect(posts).toHaveLength(1);
    expect(mails).toHaveLength(2);
  });

  it("are tried again after a refusal, at most three times, and never after an unclear answer", async () => {
    discordStatus = 403;
    mailStatus = 400;
    await send("lena", "One");
    await tick();
    expect(recordOpsEvent).toHaveBeenCalledWith("[discord] article notice not sent", ["status gone"]);
    expect(recordOpsEvent).toHaveBeenCalledWith("[email] article notice not sent", ["status failed"]);
    for (let i = 0; i < 5; i++) await tick(60 * 60 * 1000);
    expect(posts).toHaveLength(3);
    expect(mails).toHaveLength(6);
    // The next article brings the one nobody heard about along.
    discordStatus = 500;
    await send("lena", "Two");
    await tick();
    expect(posts).toHaveLength(5);
    await tick(60 * 60 * 1000);
    expect(posts).toHaveLength(5);
  });

  it("stay quiet where live email is off", async () => {
    vi.stubEnv("EMAIL_LIVE_ENABLED", "false");
    await send("lena", "One");
    await tick();
    expect([mails, posts]).toEqual([[], []]);
  });
});
