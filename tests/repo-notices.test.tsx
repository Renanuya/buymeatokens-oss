import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ after: [] as (() => Promise<unknown>)[], viewer: "" }));
vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  return { requireCreator: async () => users.getUserById(mocks.viewer) };
});
vi.mock("../src/lib/ops", () => ({ reportError: vi.fn(), recordOpsEvent: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: (job: () => Promise<unknown>) => void mocks.after.push(job) }));

import { dismissRepoNoticeAction, updateProfileAction } from "../src/app/dashboard/actions";
import { RepoNotices } from "../src/app/dashboard/repo-notices";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { EMAIL_DELAY, listRepoNotices, processRepoNotices, repoAddedEmail, repoOwnerEmail } from "../src/lib/repo-notices";
import { getUserById } from "../src/lib/users";
import { openTestDb, type TestDb } from "./support/test-db";

const START = 1_800_000_000_000;
let now = START;
let db: TestDb;
/** Emails the provider was asked to send, and what GitHub answers per address. */
let sent: { to: string; subject: string; text: string }[] = [];
let github: Record<string, { status: number; body?: unknown }> = {};

const repoAnswer = (fullName: string, id: number, type = "User") => ({ status: 200, body: { full_name: fullName, owner: { id, login: fullName.split("/")[0], type } } });

async function account(id: string, githubId: number, username: string | null = id) {
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, email, created_at, terms_version, terms_accepted_at, age_confirmed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, `github:${githubId}`, id, username, id, `${id}@example.dev`, START, TERMS_VERSION, START, START],
  );
}

/** Saves the project the way the Page tab does, then runs what waits for the response. */
async function choose(id: string, url: string, lookup = true) {
  mocks.viewer = id;
  const form = new FormData();
  form.set("projectUrl", url);
  form.set("projectName", "");
  expect(await updateProfileAction({}, form)).toHaveProperty("message");
  const jobs = mocks.after.splice(0);
  if (lookup) for (const job of jobs) await job();
  return jobs.length;
}
const notices = async (id: string) => listRepoNotices((await getUserById(id))!);
const tick = async (ms = EMAIL_DELAY) => {
  now += ms;
  return processRepoNotices();
};

beforeAll(async () => {
  db = await openTestDb();
  await db.exec(SCHEMA);
  await db.exec(SCHEMA);
});
afterAll(() => db.close());

beforeEach(async () => {
  now = START;
  sent = [];
  github = {};
  mocks.after.length = 0;
  vi.stubEnv("EMAIL_LIVE_ENABLED", "true");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("https://api.github.com")) {
      const answer = github[url.slice("https://api.github.com".length)] ?? { status: 403 };
      return new Response(answer.body ? JSON.stringify(answer.body) : null, { status: answer.status });
    }
    const mail = JSON.parse(String(init?.body));
    sent.push({ to: mail.to[0], subject: mail.subject, text: mail.text });
    return Response.json({ id: "mail" });
  }));
  await query("DELETE FROM users");
  await account("lena", 1);
  await account("octo", 2);
  github["/repos/octo/docsmith"] = repoAnswer("Octo/DocSmith", 2);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a project from someone else's GitHub account", () => {
  it("is saved, and both sides are told once, on the dashboard and by email", async () => {
    await choose("lena", "https://github.com/Octo/DocSmith");
    expect((await getUserById("lena"))!.projectUrl).toBe("https://github.com/Octo/DocSmith");
    expect(await notices("lena")).toEqual([{ side: "creator", creatorId: "lena", repo: "octo/docsmith", fullName: "Octo/DocSmith", owner: "Octo", organization: false }]);
    expect(await notices("octo")).toEqual([{ side: "owner", creatorId: "lena", repo: "octo/docsmith", fullName: "Octo/DocSmith", creator: "lena", username: "lena" }]);

    await tick(EMAIL_DELAY - 1);
    expect(sent).toEqual([]);
    await tick(1);
    expect(sent.map((m) => m.to).sort()).toEqual(["lena@example.dev", "octo@example.dev"]);
    await Promise.all([tick(), tick()]);
    expect(sent).toHaveLength(2);
  }, 15_000);

  it("says nothing about the creator's own repository, also after they renamed their account", async () => {
    expect(await choose("lena", "https://github.com/Lena/tool")).toBe(0);
    github["/repos/lena-old/tool"] = repoAnswer("lena/tool", 1);
    await choose("lena", "https://github.com/lena-old/tool");
    expect(await notices("lena")).toEqual([]);
    await tick();
    expect(sent).toEqual([]);
  });

  it("goes by GitHub id, so whoever took over a name is not told", async () => {
    github["/repos/octo/docsmith"] = repoAnswer("octo/docsmith", 99);
    await choose("lena", "https://github.com/octo/docsmith");
    expect(await notices("octo")).toEqual([]);
    await tick();
    expect(sent.map((m) => m.to)).toEqual(["lena@example.dev"]);
  });

  it("waits for an owner without an account, and tells them when they sign up", async () => {
    github["/repos/newbie/app"] = repoAnswer("newbie/app", 3);
    await choose("lena", "https://github.com/newbie/app");
    await tick();
    expect(sent.map((m) => m.to)).toEqual(["lena@example.dev"]);
    await tick(30 * 86_400_000);
    expect(sent).toHaveLength(1);
    await account("newbie", 3, null);
    await tick();
    expect(sent.map((m) => m.to)).toEqual(["lena@example.dev", "newbie@example.dev"]);
    expect(await notices("newbie")).toHaveLength(1);
  });

  it("tells only the creator about an organization's repository, and nobody when they are a public member", async () => {
    github["/repos/acme/kit"] = repoAnswer("acme/kit", 50, "Organization");
    github["/orgs/acme/public_members/lena"] = { status: 404 };
    github["/orgs/acme/public_members/octo"] = { status: 204 };
    await choose("lena", "https://github.com/acme/kit");
    await choose("octo", "https://github.com/acme/kit");
    expect(await notices("lena")).toMatchObject([{ side: "creator", owner: "acme", organization: true }]);
    expect(await notices("octo")).toEqual([]);
    await tick();
    expect(sent.map((m) => m.to)).toEqual(["lena@example.dev"]);
  });

  it("asks GitHub again later when it didn't answer", async () => {
    const answer = github["/repos/octo/docsmith"];
    delete github["/repos/octo/docsmith"];
    await choose("lena", "https://github.com/octo/docsmith");
    expect(await notices("lena")).toEqual([]);
    github["/repos/octo/docsmith"] = answer;
    await tick(60_000);
    expect(await notices("lena")).toEqual([]);
    await tick(10 * 60_000);
    expect(await notices("lena")).toHaveLength(1);
    expect(sent).toHaveLength(2);
  });

  it("goes away when the project is changed in time, and saving the same project again starts nothing", async () => {
    await choose("lena", "https://github.com/octo/docsmith");
    expect(await choose("lena", "https://github.com/octo/docsmith")).toBe(0);
    await choose("lena", "https://github.com/lena/tool");
    expect([...(await notices("lena")), ...(await notices("octo"))]).toEqual([]);
    await tick();
    expect(sent).toEqual([]);
  });

  it("emails an owner once per creator, however many of their repositories are added", async () => {
    github["/repos/octo/two"] = repoAnswer("octo/two", 2);
    await choose("lena", "https://github.com/octo/docsmith");
    await tick();
    await choose("lena", "https://github.com/octo/two");
    await tick();
    expect(sent.filter((m) => m.to === "octo@example.dev")).toHaveLength(1);
    expect(await notices("octo")).toMatchObject([{ fullName: "octo/two" }]);
  });

  it("tells the owner nothing about a page that is offline", async () => {
    await choose("lena", "https://github.com/octo/docsmith");
    await query("UPDATE users SET hidden_at = 1 WHERE id = 'lena'");
    expect(await notices("octo")).toEqual([]);
    await tick();
    expect(sent.map((m) => m.to)).toEqual(["lena@example.dev"]);
  });

  it("is put away by each side for itself, and by nobody else", async () => {
    await account("eve", 4);
    await choose("lena", "https://github.com/octo/docsmith");
    const form = new FormData();
    form.set("creatorId", "lena");
    form.set("repo", "octo/docsmith");
    const gotIt = async (viewer: string) => {
      mocks.viewer = viewer;
      await dismissRepoNoticeAction(form);
      return [(await notices("lena")).length, (await notices("octo")).length];
    };
    expect(await gotIt("eve")).toEqual([1, 1]);
    expect(await gotIt("octo")).toEqual([1, 0]);
    expect(await gotIt("lena")).toEqual([0, 0]);
  });

  it("sends no email while live email is off", async () => {
    vi.stubEnv("EMAIL_LIVE_ENABLED", "false");
    await choose("lena", "https://github.com/octo/docsmith");
    await tick();
    expect(sent).toEqual([]);
  });
});

describe("the wording", () => {
  it("links each side to what they can do, and escapes names", () => {
    const added = repoAddedEmail({ name: "<b>Lena</b> F", username: "lena", fullName: "octo/docsmith", owner: "octo", organization: false });
    expect(added.text).toContain("/dashboard/settings#project");
    expect(added.html).not.toContain("<b>Lena");
    expect(repoAddedEmail({ name: "Lena", username: "lena", fullName: "acme/kit", owner: "acme", organization: true }).text).not.toContain("@acme");
    const owner = repoOwnerEmail({ name: "Octo", username: "octo", fullName: "octo/docsmith", creator: "lena", creatorUsername: "lena-page" });
    for (const url of ["https://github.com/lena", "https://github.com/octo/docsmith", "/lena-page", "/lena-page#report"]) {
      expect(owner.html).toMatch(new RegExp(`<a [^>]*href="[^"]*${url}"`));
      expect(owner.text).toContain(`${url})`);
    }
    // The inbox line has the words only.
    expect(owner.preheader).toBe("Hi Octo, @lena added your repo octo/docsmith to their buymeatokens page. Support on that page goes to them, not to you.");
    for (const url of ["https://github.com/octo/docsmith", "https://github.com/octo", "/lena", "/dashboard/settings#about"]) {
      expect(added.html).toMatch(new RegExp(`<a [^>]*href="[^"]*${url}"`));
    }
  });

  it("draws both notices with a way to act and to put them away", () => {
    const html = renderToStaticMarkup(<RepoNotices notices={[
      { side: "creator", creatorId: "a", repo: "octo/docsmith", fullName: "octo/docsmith", owner: "octo", organization: false },
      { side: "owner", creatorId: "b", repo: "lena/tool", fullName: "lena/tool", creator: "eve", username: "eve-page" },
    ]} />);
    expect(html).toContain('href="/dashboard/settings#project"');
    expect(html).toContain('href="/eve-page"');
    expect(html).toContain('href="/eve-page#report"');
    for (const path of ["octo/docsmith", "octo", "lena/tool", "eve"]) expect(html).toContain(`href="https://github.com/${path}"`);
    expect(html.match(/Got it/g)).toHaveLength(2);
  });
});
