import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A creator can hide how many supporters they have and how much they sent. No number is then left in what the public loads.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, userId: "maya" }));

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
vi.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load, revalidatePath: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("../src/lib/session", async () => {
  const { getUserById } = await import("../src/lib/users");
  return {
    getCurrentUser: async () => null,
    requireCreator: async () => {
      const user = await getUserById(mocks.userId);
      if (!user) throw new Error("not signed in");
      return user;
    },
  };
});
vi.mock("../src/lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/github")>()),
  repoContributors: async () => null,
  repoStats: async () => null,
  topRepos: async () => [],
}));

import CreatorPage from "../src/app/[username]/page";
import { GET as badge } from "../src/app/api/badge/[username]/route";
import { GET as wall } from "../src/app/api/wall/[username]/route";
import { setSupportNumbersAction } from "../src/app/dashboard/actions";
import SettingsPage from "../src/app/dashboard/settings/page";
import { Board } from "../src/app/leaderboard/board";
import { loadCreatorPage } from "../src/lib/creator-page-data";
import { SCHEMA, query } from "../src/lib/db";
import { topCreators } from "../src/lib/leaderboard";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { getUserById } from "../src/lib/users";
import { visibleText } from "./visible-text";

const NOW = Date.now();
const COUNT = 23;

async function creator(id: string) {
  await query(
    `INSERT INTO users (id, auth_id, username, display_name, project_name, paypal_email, leaderboard_opt_in, goal_units, goal_started_at, goal_period, setup_done_at, created_at,
       terms_version, terms_accepted_at, age_confirmed_at)
     VALUES (?, ?, ?, ?, 'Tool', 'pay@example.com', true, 700, 1, 'one-time', 1, 1, ?, 1, 1)`,
    [id, `github:${id}`, id, id, TERMS_VERSION],
  );
}
async function support(creatorId: string, count: number) {
  for (let i = 0; i < count; i++) {
    await query(
      `INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, supporter_name, message, status, created_at, paid_at)
       VALUES (?, ?, 'live', 'paypal', 5, 500, ?, 'Keep going', 'paid', ?, ?)`,
      [`${creatorId}-${i}`, creatorId, `Person${String.fromCharCode(65 + i)}`, NOW - 1000 - i, NOW - 1000 - i],
    );
  }
}
const get = async (route: typeof badge, id: string, search = "") =>
  (await route(new Request(`http://localhost/x${search}`), { params: Promise.resolve({ username: id }) })).text();
const title = (svg: string) => /<title>([^<]*)<\/title>/.exec(svg)?.[1];
const page = async (id: string) =>
  renderToStaticMarkup(await CreatorPage({ params: Promise.resolve({ username: id }), searchParams: Promise.resolve({}) }));
const settings = async () => renderToStaticMarkup(await SettingsPage({ searchParams: Promise.resolve({}) }));
const board = async () => visibleText(renderToStaticMarkup(await Board({ period: "lifetime" })));

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA);
});
beforeEach(async () => {
  mocks.userId = "maya";
  await mocks.db.exec("TRUNCATE users CASCADE");
  await creator("maya");
  await support("maya", COUNT);
});
afterAll(async () => {
  await mocks.db.close();
});

describe("the support numbers", () => {
  it("shows everywhere for a creator who never touched the setting", async () => {
    expect((await getUserById("maya"))?.hideNumbers).toBe(false);
    expect((await loadCreatorPage((await getUserById("maya"))!)).stats).toEqual({ units: 115, supporters: COUNT });
    expect(visibleText(await page("maya"))).toMatch(/23 ?supporters/);
    expect(title(await get(badge, "maya", "?style=supporters"))).toBe("Buy me AI tokens: 23 supporters");
    expect(title(await get(wall, "maya"))).toMatch(/^Supported by 23 people: .*, 18 more$/);
    expect(await board()).toContain("23 supporters");
    expect(visibleText(await settings())).toContain("Shown · 23 supporters, 115M tokens");
    expect(visibleText(await page("maya"))).toMatch(/115M ?\/ ?700M/);
    expect(visibleText(await page("maya"))).toContain("bought 5M AI tokens");
  });

  it("are gone from every public place once hidden, while names and messages stay", async () => {
    expect(await setSupportNumbersAction(false)).toEqual({ ok: true });

    const html = await page("maya");
    // The support form's own amounts and prices are not what the creator received.
    const text = visibleText(html);
    expect(text).not.toMatch(/\b23\b|\d ?supporters?\b|115|700M|AI tokens received|Token goal|bought \d/);
    expect(html).not.toContain('role="progressbar"');
    expect(text).toContain("PersonA bought AI tokens");
    expect(text).toContain("Keep going");
    // The rest of the list still opens.
    expect(html).toMatch(/href="\/maya\?supporters=120"[^>]*>Show more</);

    // Badges already in a README keep working, without a number, whatever their style.
    for (const style of ["button", "pill", "goal", "supporters"]) {
      expect(title(await get(badge, "maya", `?style=${style}`)), style).toBe("Buy me AI tokens");
    }
    expect(title(await get(badge, "maya", "?style=flat"))).toBe("buy me AI tokens: support my work");
    expect(title(await get(wall, "maya"))).toBe("Thank you to my supporters: PersonA, PersonB, PersonC, PersonD, PersonE, and more");
    expect(await get(wall, "maya")).not.toContain('rx="13"'); // no token chip
    // The board is a ranking by tokens, so there is no place on it without them.
    expect(await topCreators("lifetime")).toEqual([]);

    // The creator still reads them, beside the switch on the Page tab, and still edits the goal there.
    const own = visibleText(await settings());
    expect(own).toContain("Hidden · 23 supporters, 115M tokens");
    expect(own).toMatch(/115M ?\/ ?700M/);

    expect(await setSupportNumbersAction(true)).toEqual({ ok: true });
    expect(visibleText(await page("maya"))).toMatch(/23 ?supporters/);
    expect((await topCreators("lifetime")).map((e) => e.username)).toEqual(["maya"]);
  });

  it("don't say on the wall or a badge that there are none", async () => {
    await creator("new");
    expect(title(await get(wall, "new"))).toBe("Be the first to buy me AI tokens");
    mocks.userId = "new";
    await setSupportNumbersAction(false);
    expect(title(await get(wall, "new"))).toBe("Buy me AI tokens");
    for (const style of ["flat", "supporters"]) expect(title(await get(badge, "new", `?style=${style}`)), style).not.toMatch(/\d/);
  });

  it("are changed only by their own creator; showing them again needs the current Terms, hiding never does", async () => {
    await creator("other");
    await query("UPDATE users SET terms_version = '2000-01-01' WHERE id = 'maya'");
    expect(await setSupportNumbersAction(false)).toEqual({ ok: true });
    expect((await getUserById("maya"))?.hideNumbers).toBe(true);
    expect((await getUserById("other"))?.hideNumbers).toBe(false);
    await expect(setSupportNumbersAction(true)).rejects.toThrow(/REDIRECT/);
    expect(await setSupportNumbersAction("no" as unknown as boolean)).toEqual({ ok: false });
    expect((await getUserById("maya"))?.hideNumbers).toBe(true);
    mocks.userId = "nobody";
    await expect(setSupportNumbersAction(false)).rejects.toThrow();
  });
});
