import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const redirected = vi.hoisted(() => vi.fn((path: string) => { throw new Error(`redirect ${path}`); }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), redirect: redirected }));

// The cache as Next keeps it: finished answers only, one entry per argument list.
const kept = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/cache", async (original) => ({
  ...(await original<typeof import("next/cache")>()),
  unstable_cache: (work: (...args: string[]) => Promise<unknown>) => async (...args: string[]) => {
    const key = JSON.stringify(args);
    if (!kept.has(key)) kept.set(key, await work(...args));
    return kept.get(key);
  },
}));

import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { printReceipt } from "../src/app/receipt/actions";
import { metadata as startMetadata } from "../src/app/receipt/page";
import { generateMetadata } from "../src/app/receipt/[owner]/[repo]/page";
import { GET as download } from "../src/app/receipt/[owner]/[repo]/image/route";
import { previewImage } from "../src/app/receipt/receipt-image";
import { ReceiptCount } from "../src/app/receipt/receipt-paper";
import {
  barcode, BARCODE_WIDTH, closingLine, countReceipt, creditedTools, labelledPercent, parseRepo, postOnX, postText, receiptSummary,
} from "../src/lib/commit-receipt";
import { INVALID_REPO, loadReceipt, receiptProblem } from "../src/lib/commit-receipt-cache";
import { nameRule } from "../src/lib/username-rules";

const realFetch = globalThis.fetch;
const AT = Date.UTC(2026, 11, 26, 12);
const CLAUDE = "Fix it\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>";
const PLAIN = "Fix it";
const messages = (ai: number, total: number) => Array.from({ length: total }, (_, i) => (i < ai ? CLAUDE : PLAIN));
const receipt = (ai: number, total: number) => countReceipt("o/r", messages(ai, total), AT);

describe("the repository people type", () => {
  it.each([
    ["owner/name", "owner/name"],
    ["  Owner/na.me_1-x ", "Owner/na.me_1-x"],
    ["owner/name/", "owner/name"],
    ["o/.github", "o/.github"],
    ["https://github.com/owner/name", "owner/name"],
    ["github.com/owner/name.git", "owner/name"],
    ["https://www.github.com/owner/name/tree/main/src?tab=x#y", "owner/name"],
    ["git@github.com:owner/name.git", "owner/name"],
    ["ssh://git@github.com/owner/name.git", "owner/name"],
  ])("reads %s", (input, repo) => expect(parseRepo(input)).toBe(repo));

  it.each([
    "", "name", "owner/", "/name", "owner/name/tree", "owner/..", "owner/.", "owner/.git", "../name", "own_er/name", "-owner/name", "owner/na me",
    "owner/name?per_page=100", "owner/name%2f..", "owner/näme", "https://gitlab.com/owner/name", "https://evil.example/github.com/owner/name",
    `${"a".repeat(40)}/name`, `owner/${"a".repeat(101)}`, `owner/name${" ".repeat(400)}`,
  ])("refuses %j", (input) => expect(parseRepo(input)).toBeNull());
});

describe("which tools a commit credits", () => {
  it.each([
    ["Co-Authored-By: Claude <noreply@anthropic.com>", ["Claude"]],
    ["co-authored-by: Claude Code", ["Claude"]],
    ["Co-authored-by: Claude", ["Claude"]],
    ["Assisted-by: Claude:claude-opus-5 sparse", ["Claude"]],
    ["🤖 Generated with [Claude Code](https://claude.com/claude-code)", ["Claude"]],
    ["Co-authored-by: Copilot <198982749+Copilot@users.noreply.github.com>", ["Copilot"]],
    ["Co-authored-by: Cursor <cursoragent@cursor.com>", ["Cursor"]],
    ["Co-authored-by: Codex <noreply@openai.com>", ["Codex"]],
    ["Co-authored-by: OpenAI GPT-6 (Codex) <noreply@openai.com>", ["Codex"]],
    ["Co-authored-by: ChatGPT <noreply@openai.com>", ["ChatGPT"]],
    ["Co-authored-by: Gemini <noreply@google.com>", ["Gemini"]],
    ["Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>", ["Gemini"]],
    ["Co-authored-by: google-labs-jules[bot] <161369871+google-labs-jules[bot]@users.noreply.github.com>", ["Jules"]],
    ["Co-authored-by: Devin AI <158243242+devin-ai-integration[bot]@users.noreply.github.com>", ["Devin"]],
    ["Co-authored-by: aider (gpt-5) <noreply@aider.chat>", ["Aider"]],
    ["Co-authored-by: Amp <amp@ampcode.com>", ["Amp"]],
    ["Co-authored-by: opencode <noreply@opencode.ai>", ["OpenCode"]],
  ])("%s", (line, tools) => expect(creditedTools(`Title\n\n${line}`)).toEqual(tools));

  // The kinds of false match found while checking the blog post's data, with made-up people.
  it.each([
    "Co-authored-by: Claude Example <claude@example.com>",
    "Co-authored-by: Claude <claude@example.com>",
    "Co-authored-by: Claude <123+claude@users.noreply.github.com>",
    "Co-authored-by: Devin Example <devin@example.com>",
    "Co-authored-by: Gemini Example <gem@example.com>",
    "Co-authored-by: Jo Example <jo@lampcode.example>",
    "Co-authored-by: Jo Campbell <jo@example.com>",
    "Co-authored-by: Raider <raider@example.com>",
    "Co-authored-by: Jo Example <jo@anthropic.com>",
    "Co-authored-by: Jo Example <jo@openai.com>",
    "Co-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
    "Signed-off-by: Claude <noreply@anthropic.com>",
    "Explain that Co-authored-by: Claude lines are counted",
    "The page is generated with Claude in mind",
    "Use the Claude and Cursor icons",
  ])("not in %s", (line) => expect(creditedTools(`Title\n\n${line}`)).toEqual([]));

  it("stays quick on a hostile message", () => {
    const started = performance.now();
    creditedTools(`Co-authored-by: ${"a ".repeat(200_000)}<${"@".repeat(200_000)}\n${" ".repeat(200_000)}`);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("the count", () => {
  it("counts a commit with two tools once, and once for each tool", () => {
    const both = `${CLAUDE}\nCo-authored-by: Claude Code <noreply@anthropic.com>\nCo-authored-by: Cursor <cursoragent@cursor.com>`;
    expect(countReceipt("o/r", [both, CLAUDE, PLAIN], AT)).toEqual({
      repo: "o/r", total: 3, labelled: 2, shared: 1, at: AT, tools: [{ name: "Claude", commits: 2 }, { name: "Cursor", commits: 1 }],
    });
  });

  it.each([[0, 60, 0], [1, 60, 2], [27, 60, 45], [59, 60, 98], [60, 60, 100], [299, 300, 99], [1, 300, 1]])("%i of %i is %i%%", (ai, total, percent) =>
    expect(labelledPercent(receipt(ai, total))).toBe(percent));

  it.each([
    [0, 60, "Nothing on the label. Have a lovely day!"],
    [1, 60, "One commit shared the credit."],
    [2, 60, "A few of these share the credit."],
    [15, 60, "Sharing the credit, now and then."],
    [30, 60, "Split right down the middle."],
    [31, 60, "Most of these share the credit."],
    [60, 60, "Credit shared on every single one."],
    [1, 1, "One commit, credit shared."],
  ])("closes %i of %i with %s", (ai, total, line) => expect(closingLine(receipt(ai, total))).toBe(line));

  it("never claims who did the work", () => {
    for (let ai = 0; ai <= 60; ai++) {
      const text = `${closingLine(receipt(ai, 60))} ${receiptSummary(receipt(ai, 60))}`;
      expect(text).not.toMatch(/\bhuman|hand-?(?:made|written)|no AI\b(?! co-author line)|wrote|written|made (?:by|with)/i);
    }
  });

  it("says how many commits there really were", () => {
    expect(receiptSummary(receipt(27, 60))).toBe("27 of the last 60 commits have an AI co-author line: Claude 27.");
    expect(receiptSummary(receipt(0, 12))).toBe("None of the last 12 commits have an AI co-author line.");
    expect(receiptSummary(receipt(1, 1))).toBe("Its only commit has an AI co-author line: Claude 1.");
  });

  it.each([
    [31, 60, "31 of the last 60 commits in o/r have an AI co-author line. What's yours?"],
    [1, 60, "1 of the last 60 commits in o/r has an AI co-author line. What's yours?"],
    [0, 60, "None of the last 60 commits in o/r have an AI co-author line. How about yours?"],
    [0, 1, "The first commit in o/r has no AI co-author line. How about yours?"],
    [1, 1, "The first commit in o/r has an AI co-author line. How about yours?"],
  ])("starts a post for %i of %i", (ai, total, text) => expect(postText(receipt(ai, total))).toBe(text));

  it("opens X's post window with the text and the receipt's address, within X's 280 characters", () => {
    const link = new URL(postOnX(receipt(31, 60), "https://buymeatokens.com/receipt/o/r"));
    expect(link.origin + link.pathname).toBe("https://x.com/intent/post");
    expect(Object.fromEntries(link.searchParams)).toEqual({ text: postText(receipt(31, 60)), url: "https://buymeatokens.com/receipt/o/r" });
    // X counts any address as 23, plus the space before it.
    const longest = { ...receipt(60, 60), repo: `${"a".repeat(39)}/${"b".repeat(100)}` };
    expect(postText(longest).length + 24).toBeLessThanOrEqual(280);
  });

  it("prints the same numbers on the page", () => {
    const html = renderToStaticMarkup(<ReceiptCount receipt={receipt(27, 60)} />);
    for (const text of ["o/r", "27", "of the last 60 commits", "33", "45%", "Counted 26 Dec 2026"]) expect(html).toContain(text);
  });

  it("draws bars inside the barcode, the same ones each time", () => {
    const bars = barcode("o/r");
    expect(bars).toEqual(barcode("O/R"));
    expect(bars).not.toEqual(barcode("o/s"));
    for (const bar of bars) expect(bar.x + bar.width).toBeLessThanOrEqual(BARCODE_WIDTH);
  });
});

describe("asking GitHub", () => {
  type Answers = { commits?: () => Response; meta?: () => Response; remaining?: number; limit?: number; limits?: () => Response };
  const commit = (message: string) => ({
    html_url: "https://github.com/Owner/Name/commit/abc",
    commit: { message, author: { name: "Private Person", email: "person@example.com" } },
  });
  function github({ commits = () => Response.json([commit(CLAUDE), commit(PLAIN)]), meta = () => Response.json({ private: false }), remaining = 60, limit = 60, limits }: Answers = {}) {
    const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      // The picture renderer loads its own code this way.
      if (String(input).startsWith("data:")) return realFetch(input, init);
      const { pathname } = new URL(String(input));
      if (pathname === "/rate_limit") return limits?.() ?? Response.json({ resources: { core: { limit, remaining, reset: (Date.now() + 600_000) / 1000 } } });
      return pathname.endsWith("/commits") ? commits() : meta();
    });
    vi.stubGlobal("fetch", mock);
    return () => mock.mock.calls.map(([url]) => new URL(String(url)).pathname).filter((path) => path !== "/rate_limit");
  }
  const props = (owner: string, repo: string) => ({ params: Promise.resolve({ owner, repo }) });

  beforeEach(() => {
    kept.clear();
    vi.stubEnv("GITHUB_TOKEN", "");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("counts with one request, keeps only the count, and asks once however the name is written", async () => {
    const asked = github();
    expect(await loadReceipt("owner/name")).toMatchObject({ state: "ok", receipt: { repo: "Owner/Name", total: 2, labelled: 1 } });
    expect(await loadReceipt("OWNER/name")).toMatchObject({ state: "ok" });
    expect(asked()).toEqual(["/repos/owner/name/commits"]);
    expect(JSON.stringify([...kept])).not.toMatch(/person|noreply|Fix it/i);
  });

  it("never lets Next store GitHub's own answer, which has people's addresses in it", async () => {
    github();
    await loadReceipt("owner/name");
    const calls = vi.mocked(fetch).mock.calls;
    expect(calls.length).toBeGreaterThan(1);
    for (const [, init] of calls) expect(init).toMatchObject({ cache: "no-store" });
  });

  it("shares one count between a page and its picture", async () => {
    const asked = github();
    await Promise.all([loadReceipt("owner/name"), loadReceipt("owner/name"), loadReceipt("Owner/Name")]);
    expect(asked()).toHaveLength(1);
  });

  it("asks nothing for a name that can't exist", async () => {
    github();
    expect(await loadReceipt("owner/..")).toEqual({ state: "invalid" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [404, "missing"], [451, "missing"], [409, "empty"],
  ])("remembers HTTP %i as %s", async (status, state) => {
    const asked = github({ commits: () => new Response("{}", { status }) });
    expect(await loadReceipt("owner/name")).toEqual({ state });
    await loadReceipt("owner/name");
    expect(asked()).toHaveLength(1);
  });

  it("treats a repository without commits as empty", async () => {
    github({ commits: () => Response.json([]) });
    expect(await loadReceipt("owner/name")).toEqual({ state: "empty" });
  });

  it.each([
    ["a refusal without a reason", { commits: () => new Response("", { status: 403 }) }],
    ["a server error", { commits: () => new Response("", { status: 502 }) }],
    ["something that isn't JSON", { commits: () => new Response("<html>") }],
    ["something that isn't a list", { commits: () => Response.json({ message: "?" }) }],
    ["no word about the limits", { limits: () => new Response("", { status: 500 }) }],
  ])("doesn't remember %s", async (_what, answers) => {
    github(answers);
    expect(await loadReceipt("owner/name")).toEqual({ state: "unavailable" });
    github();
    expect(await loadReceipt("owner/name")).toMatchObject({ state: "ok" });
  });

  it.each([[60, 30], [5000, 2500]])("leaves half of %i requests to the rest of the site", async (limit, remaining) => {
    const asked = github({ limit, remaining });
    expect(await loadReceipt("owner/name")).toMatchObject({ state: "busy" });
    expect(asked()).toEqual([]);
    github({ limit, remaining: remaining + 1 });
    expect(await loadReceipt("owner/name")).toMatchObject({ state: "ok" });
  });

  it("waits when GitHub says so", async () => {
    github({ commits: () => new Response("", { status: 429, headers: { "retry-after": "120" } }) });
    const answer = await loadReceipt("owner/name");
    expect(answer.state).toBe("busy");
    if (answer.state === "busy") expect(receiptProblem(answer)).toBe("We've reached our GitHub limit for now. Try again in 2 minutes.");
  });

  it("doesn't start a crowd of counts at once", async () => {
    const asked = github();
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => loadReceipt(`owner/name-${i}`)));
    expect(asked()).toHaveLength(8);
    expect(answers.filter((answer) => answer.state === "busy")).toHaveLength(12);
  });

  it("never shows a private repository our token can read", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-token");
    github({ meta: () => Response.json({ private: true }) });
    expect(await loadReceipt("owner/secret")).toEqual({ state: "missing" });
    github({ meta: () => new Response("", { status: 500 }) });
    expect(await loadReceipt("owner/other")).toEqual({ state: "unavailable" });
  });

  it("keeps receipts out of search, but not their preview pictures out of X", async () => {
    github();
    const found = await generateMetadata(props("owner", "name"));
    expect(found).toMatchObject({ title: "Commit receipt for Owner/Name", description: "1 of the last 2 commits has an AI co-author line: Claude 1.", robots: { index: false }, openGraph: { url: "/receipt/Owner/Name" } });
    expect(await generateMetadata(props("owner", ".."))).toMatchObject({ robots: { index: false } });
    expect(startMetadata).toMatchObject({ alternates: { canonical: "/receipt" } });
    expect(startMetadata.robots).toBeUndefined();
    expect(JSON.stringify(robots())).not.toContain("receipt");
    expect((await sitemap()).filter(({ url }) => url.includes("/receipt"))).toHaveLength(1);
    expect(nameRule("receipt")).toBe("reserved");
  });

  it("offers the picture as a file, and plain words when there is none", async () => {
    github();
    const file = await download(new Request("http://localhost/x"), props("owner", "name"));
    expect(file.headers.get("content-disposition")).toBe('attachment; filename="commit-receipt-Owner-Name.png"');
    expect(Buffer.from(await file.arrayBuffer()).subarray(1, 4).toString()).toBe("PNG");
    const none = await download(new Request("http://localhost/x"), props("owner", ".."));
    expect([none.status, none.headers.get("cache-control"), await none.text()]).toEqual([404, "no-store", INVALID_REPO]);
  });

  it("goes to the receipt's page, or says what a repository looks like", async () => {
    const form = (repo: string) => { const data = new FormData(); data.set("repo", repo); return data; };
    expect(await printReceipt({}, form("nope"))).toEqual({ error: INVALID_REPO, repo: "nope" });
    await expect(printReceipt({}, form("https://github.com/o/r"))).rejects.toThrow("redirect /receipt/o/r");
  });
});

describe("the preview picture", () => {
  it.each([
    ["blank", null],
    ["with every tool and the longest name", {
      repo: `${"a".repeat(39)}/${"b".repeat(100)}`, total: 60, labelled: 60, shared: 20, at: AT,
      tools: ["Claude", "Copilot", "Cursor", "Codex", "Gemini", "Devin"].map((name) => ({ name, commits: 20 })),
    }],
  ])("draws %s", async (_what, value) => {
    const image = await previewImage(value);
    expect(Buffer.from(await image.arrayBuffer()).subarray(1, 4).toString()).toBe("PNG");
  });
});
