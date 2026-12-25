import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// What a page shows and counts when its creator has a Stripe test key, a live PayPal, or both.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, repoLanguage: null as string | null }));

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
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));
vi.mock("../src/lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/github")>()),
  repoContributors: async () => null,
  repoStats: async (repo: string) => ({
    fullName: repo, url: `https://github.com/${repo}`, description: "", stars: 0, forks: 0, openIssues: 0, openPulls: 0,
    language: mocks.repoLanguage, pushedAt: null,
  }),
}));

import CreatorPage from "../src/app/[username]/page";
import { GET as badge } from "../src/app/api/badge/[username]/route";
import { GET as wall } from "../src/app/api/wall/[username]/route";
import { loadCreatorPage } from "../src/lib/creator-page-data";
import { SCHEMA, query } from "../src/lib/db";
import { listDirectory, setListing } from "../src/lib/directory";
import { discoverCreators, topCreators } from "../src/lib/leaderboard";
import { pageMode, pageModeSql } from "../src/lib/page-mode";
import { alertsAfter, creatorForAlertsToken, rotateAlertsToken } from "../src/lib/stream-alerts";
import { getUserById } from "../src/lib/users";

const NOW = Date.now();

/** Each creator has 7M of real support by Paula and 9M from a test card by Tess. */
async function creator(id: string, columns: { stripe?: "test" | "live"; paypal?: string | null; usdc?: string }) {
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, project_name, project_url, stripe_key_enc, stripe_mode, paypal_email, usdc_address,
       goal_units, goal_started_at, goal_period, listed_at, leaderboard_opt_in, created_at)
     VALUES (?, ?, ?, ?, ?, 'Tool', 'https://github.com/maker/tool', ?, ?, ?, ?, 70, 1, 'monthly', 1, true, 1)`,
    [id, `github:${id}`, id, id, id, columns.stripe ? "enc" : null, columns.stripe ?? null, columns.paypal ?? null, columns.usdc ?? null],
  );
  for (const [name, method, mode, units] of [["Paula", "paypal", "live", 7], ["Tess", "stripe", "test", 9]] as const) {
    await query(
      `INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, supporter_name, status, created_at, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
      [`${id}-${mode}`, id, mode, method, units, units * 100, name, NOW - 1000, NOW - 1000],
    );
  }
}

const get = async (route: typeof badge, id: string, search = "") =>
  (await route(new Request(`http://localhost/x${search}`), { params: Promise.resolve({ username: id }) })).text();
const html = async (id: string) =>
  renderToStaticMarkup(await CreatorPage({ params: Promise.resolve({ username: id }), searchParams: Promise.resolve({}) }));

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
beforeEach(async () => {
  mocks.repoLanguage = null;
  await mocks.db.exec("TRUNCATE users CASCADE");
  await creator("testcard", { stripe: "test" });
  await creator("paypal", { paypal: "pay@example.com" });
  await creator("both", { stripe: "test", paypal: "pay@example.com" });
});
afterAll(async () => {
  await mocks.db.close();
});

describe("a page's mode", () => {
  it("is test only while a Stripe test key is all there is, and the SQL says the same", async () => {
    await creator("live", { stripe: "live" });
    await creator("nothing", {});
    // A wallet can't be paid while USDC is paused, so it doesn't make a page real.
    await creator("wallet", { stripe: "test", usdc: "0x1" });
    await creator("emptypaypal", { stripe: "test", paypal: "" });
    const { rows } = await query(`SELECT id, ${pageModeSql()} AS a, ${pageModeSql("u")} AS b FROM users u ORDER BY id`);
    const modes: Record<string, string> = {};
    for (const r of rows) {
      const mode = pageMode((await getUserById(String(r.id)))!);
      expect([r.id, r.a, r.b]).toEqual([r.id, mode, mode]);
      modes[String(r.id)] = mode;
    }
    expect(modes).toEqual({ both: "live", emptypaypal: "test", live: "live", nothing: "live", paypal: "live", testcard: "test", wallet: "test" });
  });

  it.each([
    ["testcard", 9, "Tess"],
    ["paypal", 7, "Paula"],
    ["both", 7, "Paula"],
  ])("shows the same support everywhere for %s", async (id, units, name) => {
    const test = id === "testcard";
    const mark = test ? "Test " : "";
    const page = await loadCreatorPage((await getUserById(id))!);
    expect(page.stats).toEqual({ units, supporters: 1 });
    expect(page.goal?.reached).toBe(units);
    expect(page.supporters.map((s) => s.name)).toEqual([name]);

    expect(await get(badge, id)).toContain(`<title>Buy me AI tokens: ${mark}${units}M tokens</title>`);
    expect(await get(badge, id, "?style=goal")).toContain(`(${mark}${units}M / 70M tokens)`);
    expect(await get(wall, id)).toContain(`<title>${test ? "Test mode. " : ""}Supported by 1 person: ${name}</title>`);

    const alertsCreator = (await creatorForAlertsToken(await rotateAlertsToken(id)))!;
    const { alerts } = await alertsAfter(alertsCreator, `${NOW - 60_000}_a`);
    expect(alerts.map((a) => [a.name, a.test])).toEqual([[name, test]]);
  });

  it("lists a creator with a live PayPal in public, also with a test key, and one with only a test key never", async () => {
    expect((await listDirectory({})).entries.map((e) => e.username).sort()).toEqual(["both", "paypal"]);
    expect((await topCreators("lifetime")).map((e) => [e.username, e.units]).sort()).toEqual([["both", 7], ["paypal", 7]]);
    expect((await discoverCreators()).map((e) => e.username).sort()).toEqual(["both", "paypal"]);
  });

  it("says no real money moves only on a page where that is true", async () => {
    expect(await html("testcard")).toContain("Test mode:</span> no real money moves.");
    expect(await html("paypal")).not.toMatch(/test mode|4242/i);
    const both = await html("both");
    expect(both).not.toContain("no real money");
    expect(both).toContain("Cards are in test mode.</span> Other payments are real.");
    expect(both).toContain("4242 4242 4242 4242");
  });
});

describe("the main language", () => {
  const stored = async (id: string) => (await query("SELECT project_language FROM users WHERE id = ?", [id])).rows[0].project_language;
  const open = async (id: string) => loadCreatorPage((await getUserById(id))!);

  it("is stored from the linked repository, so the directory's filter finds the project", async () => {
    expect((await listDirectory({ language: "TypeScript" })).entries).toEqual([]);
    mocks.repoLanguage = "TypeScript";
    await open("paypal");
    expect((await listDirectory({ language: "TypeScript" })).entries.map((e) => [e.username, e.language])).toEqual([["paypal", "TypeScript"]]);
  });

  it("never replaces a choice, None included", async () => {
    mocks.repoLanguage = "TypeScript";
    await setListing("paypal", { listed: true, category: "", language: "Go" });
    await open("paypal");
    expect(await stored("paypal")).toBe("Go");

    await setListing("paypal", { listed: true, category: "", language: "" });
    await open("paypal");
    expect(await stored("paypal")).toBe("");
    expect((await listDirectory({})).entries.find((e) => e.username === "paypal")?.language).toBeNull();
  });

  it("stays never chosen when only another pick is saved", async () => {
    await setListing("paypal", { listed: true, category: "Web", language: "" });
    expect(await stored("paypal")).toBeNull();
    mocks.repoLanguage = "Rust";
    await open("paypal");
    expect(await stored("paypal")).toBe("Rust");
  });
});
