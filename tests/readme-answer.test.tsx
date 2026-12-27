import { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "../src/lib/users";

// "Add to README" tells the page how it went in the page's address. Only answers this site made for this creator show.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, user: null as unknown }));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[] = []) => {
      let index = 0;
      const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
});
vi.mock("../src/lib/session", () => ({
  getCurrentUser: async () => mocks.user,
  requireUser: async () => mocks.user,
  requireCreator: async () => mocks.user,
}));
vi.mock("../src/lib/reconcile", () => ({ syncCreator: async () => {} }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh() {} }),
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { url });
  },
}));
// The Page tab hands the notice to its editor, which opens the project in the browser.
vi.mock("../src/app/dashboard/settings/page-editor", () => ({
  PageEditor: (props: { readme: { notice: { text: string } | null } }) => <p>{props.readme.notice?.text}</p>,
}));

import { startReadmeBadgeAction } from "../src/app/readme-badge-actions";
import DashboardPage from "../src/app/dashboard/page";
import SettingsPage from "../src/app/dashboard/settings/page";
import DonePage from "../src/app/onboarding/done/page";
import { SCHEMA } from "../src/lib/db";
import { seedDemoData } from "../src/lib/demo-seed";
import { githubRepo } from "../src/lib/profile";
import { readmeAnswerNotice, signReadmeAnswer } from "../src/lib/readme-answer";
import { README_RETURN_PATHS, README_STATE_COOKIE } from "../src/lib/readme-badge";
import { finishReadmeBadge } from "../src/lib/readme-badge-callback";
import { withoutReadmeAnswer } from "../src/lib/readme-check";
import { getUserByUsername } from "../src/lib/users";

const SHA = "c".repeat(40);
const PAGES = { "/dashboard": DashboardPage, "/dashboard/settings": SettingsPage, "/onboarding/done": DonePage };
let user: User;
let repo: string;

async function open(path: keyof typeof PAGES, query: Record<string, string>) {
  return renderToStaticMarkup(await PAGES[path]({ searchParams: Promise.resolve(query) }));
}
const queryOf = (url: string) => Object.fromEntries(new URL(url, "http://localhost:3000").searchParams);

beforeAll(async () => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await seedDemoData();
  user = { ...(await getUserByUsername("demo-full"))!, authId: "github:42" };
  repo = githubRepo(user.projectUrl)!;
});
afterAll(async () => {
  await mocks.db.close();
});
beforeEach(() => {
  mocks.user = user;
  vi.stubEnv("SESSION_SECRET", "test-session-secret-that-is-long-enough");
  vi.stubEnv("GITHUB_CLIENT_ID", "cid");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("on every page Add to README returns to", () => {
  it.each(README_RETURN_PATHS)("%s shows an answer made for this creator and ignores a plain one", async (path) => {
    const pull = { readme: "pull", pr: "57" };
    expect(await open(path, signReadmeAnswer(user.id, pull))).toContain("the badge came as a pull request");
    expect(await open(path, pull)).not.toContain("pull request");
    expect(await open(path, { ...pull, until: String(Date.now() + 60_000), sig: "x".repeat(43) })).not.toContain("pull request");
  });

  it.each(README_RETURN_PATHS)("%s still says why it didn't start, and what GitHub answered", async (path) => {
    const form = new FormData();
    form.set("back", path);
    form.set("repo", "someone/else");
    const { url } = (await startReadmeBadgeAction(form).catch((e: unknown) => e)) as { url: string };
    expect(url.startsWith(`${path}?readme=changed&`)).toBe(true);
    expect(await open(path, queryOf(url))).toContain("Your project changed in the meantime");

    const cookie = JSON.stringify({ state: "readme.s", user: user.id, style: "pill", theme: "iris", back: path, repo });
    const back = (query: string, withCookie = true) =>
      finishReadmeBadge(
        new NextRequest(`http://localhost:3000/api/auth/github/callback?${query}`, {
          headers: withCookie ? { cookie: `${README_STATE_COOKIE}=${encodeURIComponent(cookie)}` } : {},
        }),
      );
    const denied = (await back("error=access_denied")).headers.get("location")!;
    expect(new URL(denied).pathname).toBe(path);
    // React escapes the apostrophe.
    expect(await open(path, queryOf(denied))).toContain("GitHub access wasn&#x27;t granted");
    // The cookie ran out while GitHub was asking: back to the dashboard, with a reason.
    const late = (await back("code=c&state=readme.s", false)).headers.get("location")!;
    expect(await open("/dashboard", queryOf(late))).toContain("GitHub didn&#x27;t answer");
  });
});

describe("a signed answer", () => {
  const NOW = 1_800_000_000_000;
  const added = { readme: "added", sha: SHA, place: "end", repo: "maker/tool" };
  const notice = (query: Record<string, string | string[]>, id = "u1", now = NOW) => readmeAnswerNotice(query, id, "maker/tool", now);

  it("counts only for the creator, the values and the few minutes it was made for", () => {
    const signed = signReadmeAnswer("u1", added, NOW);
    expect(notice(signed)).toMatchObject({ tone: "success", link: { href: `https://github.com/maker/tool/commit/${SHA}` } });
    expect(notice(signed, "u2")).toBeNull();
    expect(notice(signed, "u1", NOW + 5 * 60_000 - 1)).not.toBeNull();
    expect(notice(signed, "u1", NOW + 5 * 60_000)).toBeNull();
    const changes: Record<string, string>[] = [{ readme: "pull" }, { sha: "d".repeat(40) }, { place: "links" }, { repo: "" }, { pr: "57" }, { until: String(NOW * 2) }, { sig: "" }];
    for (const change of changes) {
      expect(notice({ ...signed, ...change })).toBeNull();
    }
    expect(notice(added)).toBeNull();
    expect(notice({})).toBeNull();
  });

  it("can't have its values moved from one to another", () => {
    const { until, sig } = signReadmeAnswer("u1", { readme: "pull", pr: "12" }, NOW);
    expect(notice({ readme: "pull", sha: "12", until, sig })).toBeNull();
    expect(notice({ readme: "pull", pr: ["57", "12"], until, sig })).toBeNull();
  });

  it("leaves the address whole once it is read", () => {
    const query = new URLSearchParams({ tab: "1", ...signReadmeAnswer("u1", added, NOW) });
    expect(withoutReadmeAnswer(`https://x.test/dashboard?${query}#readme-badge`)).toBe("/dashboard?tab=1#readme-badge");
  });
});
