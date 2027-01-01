import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { openTestDb, type TestDb } from "./support/test-db";

const mail = vi.hoisted(() => ({ deliver: vi.fn() }));
vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));
vi.mock("../src/lib/email", () => ({ deliverEmail: mail.deliver, emailConfigured: () => true, testEmailRecipient: () => "inbox@example.com" }));

import { NextRequest } from "next/server";
import { POST } from "../src/app/api/csp-report/route";
import { CSP_HEADER, HEAD_SCRIPTS, scriptPolicy } from "../src/lib/csp";
import { SCHEMA, query } from "../src/lib/db";
import { processOpsAlerts, recordOpsEvent } from "../src/lib/ops";
import { config, proxy } from "../src/proxy";

const proxied = (path: string) => config.matcher.some(({ source }) =>
  new RegExp(`^${source.replace("/:path*", "(?:/.*)?").replace(/:\w+\(/g, "(").replace(/\/:\w+/g, "/[^/]+")}$`).test(path));

describe("script policy", () => {
  it("only reports for now", () => {
    expect(CSP_HEADER).toBe("Content-Security-Policy-Report-Only");
  });

  it("allows an inline script by nonce or hash where a page has a nonce, and never both ways at once", () => {
    const strict = scriptPolicy("abc");
    expect(strict).toContain("'nonce-abc'");
    expect(strict).not.toContain("unsafe-inline");
    for (const script of HEAD_SCRIPTS) expect(strict).toContain(createHash("sha256").update(script).digest("base64"));
    expect(scriptPolicy()).toContain("script-src 'self' 'unsafe-inline';");
    expect(scriptPolicy()).not.toContain("sha256-"); // a hash would switch 'unsafe-inline' off
  });

  it("knows every inline script of the layout", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout.match(/<InlineScript /g)).toHaveLength(HEAD_SCRIPTS.length);
  });

  it("gives each request its own nonce, on the page and in the answer, whatever the visitor sends", () => {
    const [first, second] = [0, 1].map(() =>
      proxy(new NextRequest("https://buymeatokens.com/maker", { headers: { "Content-Security-Policy": "script-src 'nonce-mine'" } })));
    const policy = first.headers.get(CSP_HEADER)!;
    expect(policy).toMatch(/'nonce-[A-Za-z0-9+/=]{20,}'/);
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
    // What browsers enforce stays the frame rule: they skip the made-up directive, which hands Next.js the nonce on Vercel.
    expect(first.headers.get("Content-Security-Policy")).toMatch(/^frame-ancestors 'self'; script-src-trial 'nonce-[^']+'$/);
    expect(second.headers.get(CSP_HEADER)).not.toBe(policy);
  });

  it("covers the pages rendered per request and '/', and none that are prerendered", () => {
    for (const path of ["/maker", "/a-b-1", "/maker/thanks", "/login", "/apply", "/dashboard", "/dashboard/stripe", "/admin/creators/1", "/onboarding/name", "/alerts/bmta_x", "/discord/roles", "/"]) {
      expect(proxied(path), path).toBe(true);
    }
    for (const path of ["/tr", "/faq/taxes", "/blog/post", "/leaderboard/daily", "/roadmap/planned/payments", "/widget.js", "/favicon.ico", "/_next/static/a.js", "/api/avatar/x", "/opengraph-image"]) {
      expect(proxied(path), path).toBe(false);
    }
    // A new page with one part in its address is either rendered per request or on the proxy's list of those that aren't.
    const pages = readdirSync("src/app", { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("[") && existsSync(`src/app/${entry.name}/page.tsx`))
      .map((entry) => entry.name);
    const perRequest = pages.filter((name) => proxied(`/${name}`)).sort();
    expect(perRequest).toEqual(["admin", "apply", "dashboard", "login", "onboarding"]);
  });
});

describe("reports about the script policy", () => {
  let db: TestDb;
  beforeAll(async () => {
    db = await openTestDb();
    await db.exec(SCHEMA);
  });
  afterAll(() => db.close());
  beforeEach(() => db.exec("TRUNCATE ops_events"));

  const report = { "effective-directive": "script-src-elem", "blocked-uri": "https://evil.example/a.js?secret=1", "document-uri": "https://buymeatokens.com/maker?x=1" };
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    POST(new Request("https://buymeatokens.com/api/csp-report", {
      method: "POST",
      headers: { "User-Agent": "Mozilla/5.0 Chrome/143", ...headers },
      body: typeof body === "string" ? body : JSON.stringify({ "csp-report": body }),
    }));
  const rows = async () => (await query("SELECT tag, detail, count FROM ops_events ORDER BY tag")).rows.map((r) => [r.tag, r.detail, Number(r.count)]);

  it("keeps the rule, the kind of page and the host, and nothing that names a person", async () => {
    await post(report);
    await post({ ...report, "document-uri": "https://buymeatokens.com/someone-else" });
    await post({ ...report, "blocked-uri": "inline", "document-uri": "https://buymeatokens.com/alerts/bmta_secret" });
    expect(await rows()).toEqual([
      ["[csp] script-src-elem, address, on /[username]", "evil.example", 2],
      ["[csp] script-src-elem, inline, on /alerts", "inline", 1],
    ]);
  });

  it("ignores extensions, other sites, bots, unknown rules and anything that isn't a report", async () => {
    await post({ ...report, "source-file": "chrome-extension://abc/x.js" });
    await post({ ...report, "blocked-uri": "moz-extension" });
    await post(report, { "Sec-Fetch-Site": "cross-site" });
    await post(report, { "User-Agent": "curl/8" });
    await post({ ...report, "effective-directive": "made-up" });
    for (const body of ["not json", "null", "[]", "{}", "x".repeat(20_000)]) expect((await post(body)).status).toBe(204);
    expect(await rows()).toEqual([]);
  });

  it("never mails them, and still mails real problems", async () => {
    mail.deliver.mockResolvedValue({ status: "accepted" });
    await post(report);
    expect(await processOpsAlerts()).toMatchObject({ sent: 0, groups: 0 });
    await recordOpsEvent("[checkout]", [new Error("Boom")]);
    expect(await processOpsAlerts()).toMatchObject({ sent: 1, groups: 1 });
  });
});
