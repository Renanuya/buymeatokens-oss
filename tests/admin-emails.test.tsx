import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => mocks.user }));

import EmailsPage from "../src/app/admin/emails/page";
import TemplatesPage from "../src/app/admin/emails/templates/page";
import { REMINDER_TEMPLATE, WELCOME_TEMPLATE } from "../src/lib/creator-emails";
import { SCHEMA, query } from "../src/lib/db";
import { EMAILS_PAGE_SIZE, emailFilters, listEmails } from "../src/lib/email-log";

const NOW = 1_800_000_000_000;
const ADMIN = { id: "admin", authId: "github:9", login: "boss" };
type Params = Record<string, string>;
const list = async (params: Params = {}, page = 1) => listEmails(emailFilters(params), page);
const sent = async (params: Params = {}) => renderToStaticMarkup(await EmailsPage({ searchParams: Promise.resolve(params) }));
const templates = async (params: Params = {}) => renderToStaticMarkup(await TemplatesPage({ searchParams: Promise.resolve(params) }));
const delivery = (user: string, template: string, status: string, at: number, attempts = 1) =>
  query("INSERT INTO creator_email_deliveries (user_id, template, status, attempted_at, attempt_count) VALUES (?, ?, ?, ?, ?)", [user, template, status, at, attempts]);

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
afterAll(() => mocks.db.close());
beforeEach(async () => {
  vi.stubEnv("ADMIN_GITHUB_IDS", "9");
  vi.stubEnv("APP_URL", "https://buymeatokens.test");
  await mocks.db.exec("TRUNCATE users CASCADE");
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, email, created_at) VALUES
     ('ada', 'github:1', 'Ada-Dev', 'ada', 'Ada', 'ada@example.com', 1), ('bo', 'github:2', 'bo', NULL, 'Bo', 'bo@example.com', 1),
     ('admin', 'github:9', 'boss', 'boss', 'Boss', 'boss@example.com', 1)`,
  );
  mocks.user = ADMIN;
});
afterEach(() => vi.unstubAllEnvs());

describe("the emails sent to creators", () => {
  beforeEach(async () => {
    await query("INSERT INTO creator_email_flows (user_id, registered_at, reminder_due_at, reminder_kind) VALUES ('ada', 1, 1, 'badge')");
    await delivery("ada", WELCOME_TEMPLATE, "sent", NOW);
    await delivery("ada", REMINDER_TEMPLATE, "failed", NOW + 1, 2);
    await delivery("bo", WELCOME_TEMPLATE, "unknown", NOW + 2);
    await delivery("bo", "usdc-paused-v1", "sending", NOW + 3);
    await delivery("admin", `${WELCOME_TEMPLATE}-test-letter-v2-welcome`, "sent", NOW + 4);
    // Two payments announced together are one email; one that was skipped is none.
    for (const [id, status, at] of [["d1", "sent", NOW + 5], ["d2", "sent", NOW + 5], ["d3", "sent", NOW + 6], ["d4", "skipped", NOW + 7]] as const) {
      await query("INSERT INTO donations (id, creator_id, stripe_mode, units, amount_cents, created_at) VALUES (?, 'ada', 'live', 1, 500, 1)", [id]);
      await query("INSERT INTO support_notifications (donation_id, creator_id, status, attempted_at) VALUES (?, 'ada', ?, ?)", [id, status, at]);
    }
  });

  it("lists every kind once, newest first, and leaves test sends out", async () => {
    const { emails, counts } = await list();
    expect(emails.map((e) => [e.creator.id, e.kind, e.state, e.payments])).toEqual([
      ["ada", "support", "sent", 1], ["ada", "support", "sent", 2], ["bo", "notice", "unsure", 0],
      ["bo", "welcome", "unsure", 0], ["ada", "reminder", "failed", 0], ["ada", "welcome", "sent", 0],
    ]);
    expect(new Set(emails.map((e) => e.key)).size).toBe(emails.length);
    expect(counts).toEqual({ all: 6, sent: 3, failed: 1, unsure: 2 });
    expect((await list({ kind: "test" })).emails).toMatchObject([{ kind: "test", creator: { id: "admin" } }]);
  });

  it("filters by creator, email and status, and ignores what it doesn't know", async () => {
    expect((await list({ creator: "@ADA" })).counts).toMatchObject({ all: 4, failed: 1 });
    expect((await list({ creator: "ada-dev", kind: "support" })).counts.all).toBe(2);
    expect((await list({ state: "failed" })).emails).toMatchObject([{ kind: "reminder", reminder: "badge", attempts: 2 }]);
    expect(emailFilters({ state: "toString", kind: "constructor" })).toEqual({ creator: "", state: "all", kind: "" });
  });

  it("shows them with the status in words and a link to the creator", async () => {
    const html = await sent();
    for (const text of ["All (6)", "Failed (1)", "Not confirmed (2)", "Badge reminder", "2 tries", "You got support (2 payments)", 'href="/admin/creators/ada"']) expect(html).toContain(text);
    expect(html).not.toContain("example.com");
    expect(await sent({ state: "failed" })).toContain("tried up to three times");
    expect(await sent({ creator: "nobody" })).toContain("No emails match.");
  });

  it("pages a long list and stays inside it", async () => {
    await query("INSERT INTO creator_email_deliveries (user_id, template, status, attempted_at) SELECT 'bo', 'notice-' || i, 'sent', i FROM generate_series(1, ?::int) i", [EMAILS_PAGE_SIZE]);
    expect((await list()).emails).toHaveLength(EMAILS_PAGE_SIZE);
    expect(await list({}, 99)).toMatchObject({ page: 2, pages: 2 });
    expect((await list({}, Number.NaN)).page).toBe(1);
  });
});

describe("the email templates", () => {
  it("previews each one with the admin's own name", async () => {
    expect(await templates()).toContain("Welcome to buymeatokens");
    expect(await templates({ kind: "badge" })).toContain("Your README badge is ready to share");
    expect(await templates({ kind: "toString" })).toBe(await templates());
  });

  it("offers a test only when it can be sent", async () => {
    expect(await templates()).not.toContain("Send me a test");
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "buymeatokens <hello@example.com>");
    vi.stubEnv("EMAIL_TEST_TO", "inbox@example.com");
    expect(await templates()).toContain("Send me a test");
  });

  it("says so when the admin has no email address", async () => {
    await query("UPDATE users SET email = NULL WHERE id = 'admin'");
    expect(await templates()).toContain("no email address");
  });
});

it("is closed to everyone else", async () => {
  for (const user of [null, { id: "ada", authId: "github:1" }]) {
    mocks.user = user;
    await expect(sent()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(templates()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  }
});
