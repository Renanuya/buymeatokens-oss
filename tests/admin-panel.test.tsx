import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, getCurrentUser: vi.fn() }));
vi.mock("../src/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/db")>()),
  query: async (sql: string, args: unknown[] = []) => {
    let index = 0;
    const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
}));
vi.mock("../src/lib/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { hidePagesAction, removeSupporterTextAction, setPageHiddenAction } from "../src/app/admin/actions";
import CreatorAdminPage from "../src/app/admin/creators/[id]/page";
import { GET as exportCreators } from "../src/app/admin/creators/export/route";
import { loadCreator } from "../src/app/admin/creators/creator-detail";
import CreatorsPage from "../src/app/admin/creators/page";
import PaymentsPage from "../src/app/admin/payments/page";
import { GET as wall } from "../src/app/api/wall/[username]/route";
import { ALL_PAYMENTS, adminOverview, creatorExtras, listPayments, overviewRange, paymentFilters, removeSupporterText, setPageHidden } from "../src/lib/admin-panel";
import { registrationFilters, registrationOverview } from "../src/lib/creator-activity";
import { SCHEMA, query } from "../src/lib/db";
import { listDirectory } from "../src/lib/directory";
import { topCreators } from "../src/lib/leaderboard";
import { getPublicCreator } from "../src/lib/page-creator";
import { listRecentCreators } from "../src/lib/recent-creators";
import { listIndexableCreators } from "../src/lib/seo";
import { getUserByUsername } from "../src/lib/users";

const NOW = Date.UTC(2026, 11, 28, 12);
const DAY = 86_400_000;
const admin = { id: "boss", login: "boss", authId: "github:1" };

async function account(id: string, authId = `github:${id}`, createdAt = NOW - DAY) {
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, bio, paypal_email, created_at, listed_at, leaderboard_opt_in)
     VALUES (?, ?, ?, ?, ?, 'Builds things', 'pay@example.com', ?, ?, true)`,
    [id, authId, `${id}-gh`, id, id.toUpperCase(), createdAt, createdAt],
  );
}
async function payment(id: string, creator: string, extra: { status?: string; cents?: number; refunded?: number; method?: string; mode?: string; at?: number; paid?: boolean } = {}) {
  const at = extra.at ?? NOW - DAY;
  const status = extra.status ?? "paid";
  await query(
    `INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, refunded_cents, supporter_name, message, status, created_at, paid_at)
     VALUES (?, ?, ?, ?, 5, ?, ?, 'Sam', 'Nice work', ?, ?, ?)`,
    [id, creator, extra.mode ?? "live", extra.method ?? "paypal", extra.cents ?? 500, extra.refunded ?? 0, status, at, extra.paid ?? status === "paid" ? at : null],
  );
}
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA); // Applied again on every change, so it has to be repeatable.
});
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users, donations, ops_events, admin_actions CASCADE");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  vi.stubEnv("ADMIN_GITHUB_IDS", "1");
  mocks.getCurrentUser.mockReset().mockResolvedValue(admin);
  await account("boss", "github:1");
  await account("ada");
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
afterAll(async () => { await mocks.db.close(); });

describe("the overview's totals", () => {
  it("counts confirmed live support of real accounts, against the 30 days before", async () => {
    await account("demo", "dev:demo");
    await account("old", "github:old", NOW - 40 * DAY);
    await payment("now", "ada", { cents: 700, refunded: 300 });
    await payment("before", "ada", { cents: 200, at: NOW - 31 * DAY });
    await payment("older", "ada", { at: NOW - 61 * DAY });
    await payment("test", "ada", { mode: "test" });
    await payment("open", "ada", { status: "pending" });
    await payment("back", "ada", { status: "failed", paid: true });
    await payment("demo", "demo");
    await query("INSERT INTO page_visits (creator_id, day, source, visitors) VALUES ('ada', ?, 'direct', 4), ('ada', ?, 'x', 2), ('demo', ?, 'direct', 9)",
      [Date.UTC(2026, 11, 28), Date.UTC(2026, 10, 28), Date.UTC(2026, 11, 28)]);
    const month = await adminOverview("30d", NOW);
    expect(month).toMatchObject({
      cents: { now: 700, before: 200 }, payments: { now: 1, before: 1 }, signups: { now: 2, before: 1 }, visitors: { now: 4, before: 2 }, alerts: 0,
      top: [{ id: "ada", name: "ADA", cents: 700 }],
    });
    expect(month.cents.points).toHaveLength(30);
    // Yesterday's payment is the last but one day; the one from 31 days ago is a day before today's place in the range before.
    expect(month.cents.points[28]).toEqual({ start: Date.UTC(2026, 11, 27), now: 700, before: 200 });
    expect(month.visitors.points[29]).toEqual({ start: Date.UTC(2026, 11, 28), now: 4, before: 2 });

    const year = await adminOverview("12m", NOW);
    expect(year.cents).toMatchObject({ now: 1400, before: 0 });
    expect(year.cents.points.slice(-3).map((p) => p.now)).toEqual([500, 200, 700]);
    expect((await adminOverview("7d", NOW)).cents).toMatchObject({ now: 700, before: 0 });
  });

  it("reads the range from the address", () => {
    expect(["7d", "12m", "x", undefined].map(overviewRange)).toEqual(["7d", "12m", "30d", "30d"]);
  });
});

describe("payments of every creator", () => {
  beforeEach(async () => {
    await account("linus");
    await payment("p1", "ada", { at: NOW - 1 * DAY });
    await payment("p2", "linus", { at: NOW - 2 * DAY, method: "stripe", cents: 400, refunded: 100 });
    await payment("p3", "ada", { at: NOW - 3 * DAY, status: "failed", paid: true });
    await payment("p4", "ada", { at: NOW - 4 * DAY, status: "failed" }); // A checkout that couldn't be opened.
    await payment("p5", "ada", { at: NOW - 5 * DAY, status: "pending" });
    await payment("p6", "ada", { at: NOW - 6 * DAY, status: "expired" });
    await payment("p7", "ada", { mode: "test" });
  });
  const ids = async (params: Record<string, string>) => (await listPayments(paymentFilters(params))).payments.map((p) => p.id);

  it("filters by status, method, mode and creator", async () => {
    expect(await ids({})).toEqual(["p1", "p2", "p3"]);
    expect(await ids({ state: "refunded" })).toEqual(["p2"]);
    expect(await ids({ state: "reversed" })).toEqual(["p3"]);
    expect(await ids({ state: "pending" })).toEqual(["p5"]);
    expect(await ids({ state: "expired" })).toEqual(["p6"]);
    expect(await ids({ method: "stripe" })).toEqual(["p2"]);
    expect(await ids({ mode: "test" })).toEqual(["p7"]);
    for (const creator of ["linus", "@Linus", "/linus", "linus-gh"]) expect(await ids({ creator }), creator).toEqual(["p2"]);
    expect(await ids({ creator: "lin" })).toEqual([]);
    expect(paymentFilters({ state: "constructor", method: "cash", creator: "a\0b" })).toEqual(ALL_PAYMENTS);
  });

  it("adds up what still counts, and pages through all of it", async () => {
    const all = await listPayments(ALL_PAYMENTS, 2, 2);
    expect(all).toMatchObject({ total: 3, cents: 900, page: 2, pages: 2, counts: { confirmed: 3, refunded: 1, reversed: 1, pending: 1, expired: 1 } });
    expect(all.payments).toMatchObject([{ id: "p3", state: "reversed", sentCents: 500 }]);
    expect((await listPayments(ALL_PAYMENTS, 99, 2)).page).toBe(2);
    expect((await listPayments(ALL_PAYMENTS, NaN, 2)).page).toBe(1);
  });

  it("keeps one creator's payments apart from an account whose login is their address", async () => {
    await account("bob");
    await query("UPDATE users SET login = 'ada' WHERE id = 'bob'");
    await payment("hers", "ada");
    await payment("his", "bob");
    const shown = async (id: string) => (await loadCreator(id, 10))!.recent.payments.map((p) => p.id);
    expect(await shown("ada")).toContain("hers");
    expect(await shown("ada")).not.toContain("his");
    expect(await shown("bob")).toEqual(["his"]);
    // The search box still finds both.
    expect((await listPayments(paymentFilters({ creator: "ada" }))).payments.map((p) => p.id)).toEqual(expect.arrayContaining(["hers", "his"]));
  });

  it("is a 404 for everyone but admins", async () => {
    expect(renderToStaticMarkup(await PaymentsPage({ searchParams: Promise.resolve({}) }))).toContain("Nice work");
    for (const viewer of [null, { ...admin, authId: "github:2" }, { ...admin, authId: "dev:boss" }]) {
      mocks.getCurrentUser.mockResolvedValue(viewer);
      await expect(PaymentsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("404");
      await expect(CreatorAdminPage({ params: Promise.resolve({ id: "ada" }) })).rejects.toThrow("404");
      await expect(setPageHiddenAction({}, form({ userId: "ada", hide: "1", reason: "x" }))).rejects.toThrow("404");
      await expect(hidePagesAction({}, form({ userId: "ada", reason: "x" }))).rejects.toThrow("404");
      await expect(removeSupporterTextAction({}, form({ paymentId: "p1" }))).rejects.toThrow("404");
      expect((await exportCreators(new Request("http://localhost/admin/creators/export"))).status).toBe(404);
    }
    expect((await getUserByUsername("ada"))?.hiddenAt).toBeNull();
    expect((await query("SELECT message FROM donations WHERE id = 'p1'")).rows[0].message).toBe("Nice work");
  });
});

describe("hiding a page", () => {
  it("takes it off everything public, keeps the address, and puts it all back", async () => {
    await payment("p1", "ada");
    const shown = async () => ({
      page: Boolean(await getPublicCreator("ada")),
      wall: (await (await wall(new Request("http://localhost/api/wall/ada"), { params: Promise.resolve({ username: "ada" }) })).text()).includes("Sam"),
      directory: (await listDirectory({})).entries.some((e) => e.username === "ada"),
      leaderboard: (await topCreators("lifetime", NOW)).some((e) => e.username === "ada"),
      home: (await listRecentCreators()).some((e) => e.username === "ada"),
      sitemap: (await listIndexableCreators()).some((e) => e.username === "ada"),
    });
    const everywhere = { page: true, wall: true, directory: true, leaderboard: true, home: true, sitemap: true };
    expect(await shown()).toEqual(everywhere);

    expect((await setPageHiddenAction({}, form({ userId: "ada", hide: "1", reason: "  " }))).error).toContain("reason");
    expect((await setPageHiddenAction({}, form({ userId: "ada", hide: "1", reason: "Impersonation" }))).message).toBe("The page is hidden.");
    expect(await shown()).toEqual(Object.fromEntries(Object.keys(everywhere).map((key) => [key, false])));
    // Still taken, so nobody else can claim it.
    expect((await getUserByUsername("ada"))?.id).toBe("ada");
    expect((await registrationOverview(1, registrationFilters({ missing: "hidden" }))).registrations.map((u) => u.id)).toEqual(["ada"]);
    const html = renderToStaticMarkup(await CreatorAdminPage({ params: Promise.resolve({ id: "ada" }) }));
    expect(html).toContain("Put page back online");
    expect(html).toContain("Impersonation");

    expect((await setPageHiddenAction({}, form({ userId: "ada" }))).message).toBe("The page is online again.");
    expect(await shown()).toEqual(everywhere);
    expect((await creatorExtras("ada")).actions).toHaveLength(2);
  });

  it("records one action however often it is sent, and none for an unknown account", async () => {
    const results = await Promise.all([1, 2, 3].map(() => setPageHidden("boss", "ada", true, "Spam", NOW)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await creatorExtras("ada")).actions).toMatchObject([{ action: "hide_page", reason: "Spam", by: "boss-gh" }]);
    expect(await setPageHidden("boss", "nobody", true, "Spam", NOW)).toBe(false);
    expect(await setPageHidden("boss", "a\0", true, "Spam", NOW)).toBe(false);
  });
});

describe("the table of creators", () => {
  const page = async (params: Record<string, string>) => renderToStaticMarkup(await CreatorsPage({ searchParams: Promise.resolve(params) }));

  it("sorts by its columns and shows what each creator received per week", async () => {
    await account("linus", "github:linus", NOW - 2 * DAY);
    await payment("p1", "linus", { cents: 900, at: NOW - 8 * DAY });
    await payment("p2", "ada", { cents: 300 });
    await query("INSERT INTO page_visits (creator_id, day, source, visitors) VALUES ('ada', ?, 'direct', 7), ('ada', ?, 'x', 5)", [Date.UTC(2026, 11, 28), NOW - 60 * DAY]);
    const order = async (sort: string) => (await registrationOverview(1, registrationFilters({ sort }))).registrations.map((u) => u.id);
    expect(await order("received")).toEqual(["linus", "ada", "boss"]);
    expect(await order("support")).toEqual(["ada", "linus", "boss"]);
    expect((await order("visitors"))[0]).toBe("ada");
    const { registrations } = await registrationOverview(1, registrationFilters({ sort: "received" }));
    expect(registrations[0].weeklyCents).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 900, 0]);
    expect(registrations[1]).toMatchObject({ visitors: 7, lastPaidAt: NOW - DAY, methods: ["paypal"] });
    expect(await page({ sort: "received" })).toMatch(/aria-sort="descending"[^>]*><a[^>]*>Received/);
    expect(await page({ sort: "oldest" })).toMatch(/aria-sort="ascending"[^>]*><a[^>]*>Joined/);
  });

  it("opens a creator beside the list and closes back to it", async () => {
    await query("UPDATE users SET email = 'ada@example.com' WHERE id = 'ada'");
    const html = await page({ sort: "received", open: "ada" });
    expect(html).toMatch(/<aside[^>]*aria-label="ADA"/);
    expect(html).toMatch(/<a[^>]*aria-label="Close"[^>]*href="\/admin\/creators\?sort=received"/);
    expect(await page({})).not.toContain("ada@example.com");
    expect(await page({ open: "nobody" })).not.toContain("<aside");
  });

  it("exports the view or the picked creators, without emails and safe for a spreadsheet", async () => {
    await query("UPDATE users SET email = 'ada@example.com', display_name = '=1+1' WHERE id = 'ada'");
    const csv = async (search: string) => (await (await exportCreators(new Request(`http://localhost/admin/creators/export${search}`))).text()).trim().split("\r\n");
    const all = await csv("");
    expect(all).toHaveLength(3);
    expect(all.join()).toContain("'=1+1,ada-gh,ada");
    expect(all.join()).not.toContain("@example.com");
    expect(await csv("?id=ada&id=nobody")).toHaveLength(2);
    expect(await csv("?q=boss")).toHaveLength(2);
  });

  it("hides several pages for one reason, each recorded once", async () => {
    await account("linus");
    await setPageHidden("boss", "linus", true, "Earlier", NOW);
    const many = new FormData();
    for (const id of ["ada", "ada", "linus", "nobody"]) many.append("userId", id);
    expect((await hidePagesAction({}, many)).error).toContain("reason");
    many.set("reason", "Spam");
    expect(await hidePagesAction({}, many)).toEqual({ message: "1 page is hidden." });
    expect((await creatorExtras("ada")).actions).toMatchObject([{ action: "hide_page", reason: "Spam" }]);
    expect((await creatorExtras("linus")).actions).toHaveLength(1);
    expect((await hidePagesAction({}, many)).error).toContain("already hidden");
    const tooMany = form({ reason: "x" });
    for (let i = 0; i < 26; i++) tooMany.append("userId", `u${i}`);
    expect((await hidePagesAction({}, tooMany)).error).toContain("1 to 25");
  });
});

describe("removing what a supporter wrote", () => {
  it("clears the name and message once, keeps the payment, and records it without the text", async () => {
    await payment("p1", "ada");
    await payment("p2", "ada");
    expect(await removeSupporterText("boss", "p1", NOW)).toEqual({ username: "ada" });
    expect(await removeSupporterText("boss", "p1", NOW)).toBeNull();
    const rows = (await query("SELECT id, supporter_name, message, status, amount_cents FROM donations ORDER BY id")).rows;
    expect(rows).toEqual([
      { id: "p1", supporter_name: "", message: "", status: "paid", amount_cents: 500 },
      { id: "p2", supporter_name: "Sam", message: "Nice work", status: "paid", amount_cents: 500 },
    ]);
    const { actions, received } = await creatorExtras("ada");
    expect(actions).toMatchObject([{ action: "remove_supporter_text", reason: "" }]);
    expect(received).toMatchObject({ cents: 1000, payments: 2 });
  });

  it("clears the copy in the USDC payment's record, and no one else's", async () => {
    await account("linus");
    for (const [creator, id] of [["ada", "p1"], ["ada", "p2"], ["linus", "p3"]]) {
      // A hash is public, so someone can have submitted the same one on another page.
      const hash = id === "p3" ? "0xp1" : `0x${id}`;
      await query(
        `INSERT INTO usdc_payments (id, creator_id, address, tx_hash, status, supporter_name, message, created_at, expires_at)
         VALUES (?, ?, '0xa', ?, 'confirmed', 'Sam', 'Nice work', ?, ?)`, [id, creator, hash, NOW, NOW]);
    }
    await payment("p1", "ada", { method: "usdc" });
    await query("UPDATE donations SET tx_hash = '0xp1' WHERE id = 'p1'");
    await removeSupporterText("boss", "p1", NOW);
    expect((await query("SELECT id, supporter_name, message FROM usdc_payments ORDER BY id")).rows).toEqual([
      { id: "p1", supporter_name: "", message: "" },
      { id: "p2", supporter_name: "Sam", message: "Nice work" },
      { id: "p3", supporter_name: "Sam", message: "Nice work" },
    ]);
  });
});
