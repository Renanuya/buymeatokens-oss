import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, headers: new Headers(), user: null as unknown }));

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
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => mocks.user }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => mocks.headers, cookies: async () => ({ get: () => undefined }) }));

import { reportPageAction } from "../src/app/[username]/report-action";
import { closeReportAction } from "../src/app/admin/reports/actions";
import ReportsPage from "../src/app/admin/reports/page";
import { deleteAccount } from "../src/lib/account-deletion";
import { SCHEMA, query } from "../src/lib/db";
import { REPORTS_PAGE_SIZE, REPORTS_PER_HOUR, REPORT_TEXT_KEEP_MS, listReports, openReportCount, pruneReportTexts } from "../src/lib/reports";

const HOUR = 3_600_000;
const NOW = Math.floor(Date.now() / HOUR) * HOUR + HOUR / 2;
const ADMIN = { id: "admin", authId: "github:9", login: "boss" };

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA); // every statement must be safe to repeat
});
afterAll(async () => {
  await mocks.db.close();
});
beforeEach(async () => {
  vi.stubEnv("SESSION_SECRET", "test-session-secret-that-is-long-enough");
  vi.stubEnv("APP_URL", "https://buymeatokens.test");
  vi.stubEnv("ADMIN_GITHUB_IDS", "9");
  await mocks.db.exec("TRUNCATE users CASCADE; TRUNCATE checkout_limits; TRUNCATE ops_events");
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, created_at) VALUES
     ('maker', 'github:1', 'maker', 'maker', 'Maker', ?), ('admin', 'github:9', 'boss', 'boss', 'Boss', ?)`,
    [NOW, NOW],
  );
  mocks.headers = new Headers({ "x-real-ip": "203.0.113.9" });
  mocks.user = null;
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const send = (values: Record<string, string> = {}) => reportPageAction({}, form({ username: "maker", reason: "scam", ...values }));
const close = (values: Record<string, string>) => closeReportAction({}, form(values));
const rows = async () => (await query("SELECT * FROM profile_reports ORDER BY created_at, id")).rows;
const page = async (params: Record<string, string> = {}) => renderToStaticMarkup(await ReportsPage({ searchParams: Promise.resolve(params) }));

describe("reporting a page", () => {
  it("saves a visitor's report without an account or an address", async () => {
    expect(await send({ details: " It copies\r\nsomeone's page ", email: "me@example.com" })).toEqual({ message: "sent" });
    const [report] = await rows();
    expect(report).toMatchObject({ user_id: "maker", reason: "scam", details: "It copies\nsomeone's page", reporter_email: "me@example.com", status: "open" });
    expect(JSON.stringify([report, (await query("SELECT * FROM checkout_limits")).rows])).not.toContain("203.0.113.9");
  });

  it("alerts the operator without what the reporter typed", async () => {
    await send({ details: "secret words", email: "me@example.com" });
    const { rows: events } = await query("SELECT * FROM ops_events");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toBe("/maker: Scam or fraud. Read it at https://buymeatokens.test/admin/reports");
    expect(events[0].detail).not.toMatch(/secret|example\.com/);
  });

  it.each([
    ["no reason", { reason: "" }],
    ["an unknown reason", { reason: "toString" }],
    ["something else without details", { reason: "other", details: "  " }],
    ["details that are too long", { details: "x".repeat(1001) }],
    ["a character Postgres can't store", { details: "a\u0000b" }],
    ["a broken email", { email: "nope" }],
    ["a page that doesn't exist", { username: "nobody" }],
  ])("refuses %s, and doesn't count it", async (_name, values) => {
    expect((await send(values)).error).toBeTruthy();
    expect(await rows()).toHaveLength(0);
    expect((await query("SELECT * FROM checkout_limits")).rows).toHaveLength(0);
  });

  it("lets one address send only so many an hour, also at once", async () => {
    const answers = await Promise.all(Array.from({ length: REPORTS_PER_HOUR + 3 }, () => send()));
    expect(answers.filter((a) => a.error?.includes("in an hour"))).toHaveLength(3);
    expect(await rows()).toHaveLength(REPORTS_PER_HOUR);
    mocks.headers = new Headers({ "x-real-ip": "203.0.113.10" });
    expect(await send()).toEqual({ message: "sent" });
  });

  it("says so when it couldn't be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(mocks.db, "query").mockRejectedValue(new Error("down"));
    expect((await send()).error).toContain("couldn't send");
  });

  it("goes with the reported account", async () => {
    await send();
    await deleteAccount("maker", "self_service");
    expect(await rows()).toHaveLength(0);
  });
});

describe("the admins' queue", () => {
  it("is closed to everyone else", async () => {
    await send();
    const id = String((await rows())[0].id);
    for (const user of [null, { id: "maker", authId: "github:1" }]) {
      mocks.user = user;
      await expect(page()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
      await expect(close({ id, decision: "dismissed" })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    }
    expect((await rows())[0].status).toBe("open");
  });

  it("shows open reports, with the reporter's words as plain text", async () => {
    await send({ details: "<script>x</script> https://bad.example" });
    await send({ reason: "spam" });
    mocks.user = ADMIN;
    const html = await page();
    expect(html).toContain("Open (2)");
    expect(html).toContain("· 1 more open");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain('href="https://bad.example');
    expect(html).toContain('href="/maker"');
  });

  it("keeps who decided what, once", async () => {
    await send();
    const id = String((await rows())[0].id);
    mocks.user = ADMIN;
    expect((await close({ id, decision: "open" })).error).toBeTruthy();
    expect(await close({ id, decision: "resolved", note: " Wrote to them " })).toEqual({});
    expect((await close({ id, decision: "dismissed" })).error).toContain("already closed");
    expect((await rows())[0]).toMatchObject({ status: "resolved", note: "Wrote to them", closed_by: "admin" });
    expect(await openReportCount()).toBe(0);
    const html = await page({ status: "resolved" });
    expect(html).toContain("by @boss");
    expect(html).toContain("Wrote to them");
    expect(html).not.toContain("Mark as resolved");
  });

  it("hides the page and closes the report in one go", async () => {
    await send();
    await send({ reason: "spam" });
    const [first, second] = (await rows()).map((r) => String(r.id));
    mocks.user = ADMIN;
    expect(await close({ id: first, decision: "hide", note: "Checked" })).toEqual({});
    // A second click, or the other report about the same page, doesn't hide it or record it again.
    expect((await close({ id: first, decision: "hide" })).error).toContain("already closed");
    expect(await close({ id: second, decision: "hide" })).toEqual({});
    expect((await query("SELECT hidden_at FROM users WHERE id = 'maker'")).rows[0].hidden_at).not.toBeNull();
    const actions = (await query("SELECT admin_id, action, reason FROM admin_actions WHERE user_id = 'maker'")).rows;
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ admin_id: "admin", action: "hide_page" });
    expect(String(actions[0].reason)).toMatch(/^Reported: .+\. Checked$/);
    expect((await rows()).map((r) => r.status)).toEqual(["resolved", "resolved"]);
  });

  it("hides once when two admins decide at the same moment", async () => {
    await send();
    const id = String((await rows())[0].id);
    mocks.user = ADMIN;
    const answers = await Promise.all([close({ id, decision: "hide" }), close({ id, decision: "hide" })]);
    expect(answers.filter((a) => !a.error)).toHaveLength(1);
    expect((await query("SELECT 1 FROM admin_actions")).rows).toHaveLength(1);
  });

  it("offers to hide only a page that is online", async () => {
    await send();
    mocks.user = ADMIN;
    expect(await page()).toContain("Hide page");
    await query("UPDATE users SET hidden_at = 1 WHERE id = 'maker'");
    expect(await page()).not.toContain('value="hide"');
  });

  it("writes only to the address the reporter left", async () => {
    await send({ email: "me@example.com?bcc=other%40example.org" });
    mocks.user = ADMIN;
    expect(await page()).toContain('href="mailto:me@example.com%3Fbcc%3Dother%2540example.org"');
  });

  it("filters by reason, within a status", async () => {
    await send({ details: "about a scam" });
    await send({ reason: "spam", details: "about spam" });
    await send({ reason: "spam", details: "more spam" });
    mocks.user = ADMIN;
    const spam = await page({ reason: "spam" });
    expect(spam).toContain("Open (2)");
    for (const label of ["All (3)", "Scam (1)", "Spam (2)", "Impersonation (0)"]) expect(spam).toContain(label);
    expect(spam).toContain("about spam");
    expect(spam).not.toContain("about a scam");
    // The status tabs and the rows keep the reason.
    expect(spam).toContain('href="/admin/reports?status=resolved&amp;reason=spam"');
    expect(spam).toMatch(/href="\/admin\/reports\?reason=spam&amp;open=/);
    expect(await page({ reason: "link" })).toContain("No open reports with the reason");
    for (const reason of ["toString", "nope", "a\u0000"]) expect(await page({ reason })).toBe(await page());
    expect(await listReports("open", 9, "spam")).toMatchObject({ total: 2, page: 1, pages: 1 });
  });

  it("still counts and shows a reason it no longer knows", async () => {
    await query("INSERT INTO profile_reports (id, user_id, reason, created_at) VALUES ('old', 'maker', 'retired', ?)", [NOW]);
    mocks.user = ADMIN;
    const html = await page();
    expect(html).toContain("All (1)");
    expect(html).toContain("retired");
  });

  it("pages a long list and stays inside it", async () => {
    for (let i = 0; i <= REPORTS_PAGE_SIZE; i++) {
      await query("INSERT INTO profile_reports (id, user_id, reason, created_at) VALUES (?, 'maker', 'spam', ?)", [`r${i}`, NOW + i]);
    }
    expect((await listReports("open", 1)).reports[0].id).toBe(`r${REPORTS_PAGE_SIZE}`);
    expect(await listReports("open", 99)).toMatchObject({ page: 2, pages: 2, reports: [{ id: "r0" }] });
    expect((await listReports("open", Number.NaN)).page).toBe(1);
  });

  it("forgets what reporters typed 90 days after closing", async () => {
    await send({ details: "old", email: "me@example.com" });
    await send({ details: "still open", email: "me@example.com" });
    const old = (await rows()).find((r) => r.details === "old")!;
    mocks.user = ADMIN;
    await close({ id: String(old.id), decision: "dismissed", note: "fine" });
    await pruneReportTexts(NOW + REPORT_TEXT_KEEP_MS);
    expect((await rows()).map((r) => r.details).sort()).toEqual(["old", "still open"]);
    await pruneReportTexts(NOW + REPORT_TEXT_KEEP_MS + 1);
    const after = await rows();
    expect(after.find((r) => r.id === old.id)).toMatchObject({ details: "", reporter_email: null, reason: "scam", status: "dismissed", note: "fine" });
    expect(after.find((r) => r.id !== old.id)).toMatchObject({ details: "still open", reporter_email: "me@example.com" });
  });
});
