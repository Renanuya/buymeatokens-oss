import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A creator can hide how many supporters they have. The number is then gone from everything the public can load.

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
import { setSupporterCountAction } from "../src/app/dashboard/actions";
import SettingsPage from "../src/app/dashboard/settings/page";
import { Board } from "../src/app/leaderboard/board";
import { SUPPORTERS_SHOWN } from "../src/components/creator-page";
import { loadCreatorPage } from "../src/lib/creator-page-data";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { getUserById } from "../src/lib/users";
import { visibleText } from "./visible-text";

const NOW = Date.now();
const COUNT = 23;

async function creator(id: string) {
  await query(
    `INSERT INTO users (id, auth_id, username, display_name, project_name, paypal_email, leaderboard_opt_in, setup_done_at, created_at,
       terms_version, terms_accepted_at, age_confirmed_at)
     VALUES (?, ?, ?, ?, 'Tool', 'pay@example.com', true, 1, 1, ?, 1, 1)`,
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

describe("the supporter count", () => {
  it("shows everywhere for a creator who never touched the setting", async () => {
    expect((await getUserById("maya"))?.hideSupporterCount).toBe(false);
    expect((await loadCreatorPage((await getUserById("maya"))!)).stats).toEqual({ units: 115, supporters: COUNT });
    expect(visibleText(await page("maya"))).toMatch(/23 ?supporters/);
    expect(title(await get(badge, "maya", "?style=supporters"))).toBe("Buy me AI tokens: 23 supporters");
    expect(title(await get(wall, "maya"))).toMatch(/^Supported by 23 people: .*, 18 more$/);
    expect(await board()).toContain("23 supporters");
    expect(visibleText(await settings())).toContain("Shown · 23 supporters");
  });

  it("is gone from every public place once hidden, while names, messages and tokens stay", async () => {
    expect(await setSupporterCountAction(false)).toEqual({ ok: true });

    const model = await loadCreatorPage((await getUserById("maya"))!);
    expect(model.stats).toEqual({ units: 115, supporters: null });
    const html = await page("maya");
    const text = visibleText(html);
    expect(text).not.toMatch(/\b23\b|\d ?supporters?\b/);
    expect(text).toContain("AI tokens received");
    expect(text).toContain("PersonA");
    expect(text).toContain("Keep going");
    // The rest of the list still opens.
    expect(model.supporters).toHaveLength(SUPPORTERS_SHOWN);
    expect(html).toMatch(/href="\/maya\?supporters=120"[^>]*>Show more</);

    // A supporters badge already in a README turns into the regular button.
    expect(await get(badge, "maya", "?style=supporters")).toBe(await get(badge, "maya"));
    expect(title(await get(wall, "maya"))).toBe("Thank you to my supporters: PersonA, PersonB, PersonC, PersonD, PersonE, and more");
    const ranked = await board();
    expect(ranked).toContain("115M tokens");
    expect(ranked).not.toMatch(/\d supporters?\b/);

    // The creator still reads it, beside the switch on the Page tab.
    expect(visibleText(await settings())).toContain("Hidden from visitors · 23 supporters");

    expect(await setSupporterCountAction(true)).toEqual({ ok: true });
    expect(visibleText(await page("maya"))).toMatch(/23 ?supporters/);
  });

  it("doesn't say on the wall that there are none", async () => {
    await creator("new");
    expect(title(await get(wall, "new"))).toBe("Be the first to buy me AI tokens");
    mocks.userId = "new";
    await setSupporterCountAction(false);
    expect(title(await get(wall, "new"))).toBe("Buy me AI tokens");
    expect(title(await get(badge, "new", "?style=supporters"))).not.toMatch(/\d/);
  });

  it("is changed only by its own creator; showing it again needs the current Terms, hiding never does", async () => {
    await creator("other");
    await query("UPDATE users SET terms_version = '2000-01-01' WHERE id = 'maya'");
    expect(await setSupporterCountAction(false)).toEqual({ ok: true });
    expect((await getUserById("maya"))?.hideSupporterCount).toBe(true);
    expect((await getUserById("other"))?.hideSupporterCount).toBe(false);
    await expect(setSupporterCountAction(true)).rejects.toThrow(/REDIRECT/);
    expect(await setSupporterCountAction("no" as unknown as boolean)).toEqual({ ok: false });
    expect((await getUserById("maya"))?.hideSupporterCount).toBe(true);
    mocks.userId = "nobody";
    await expect(setSupporterCountAction(false)).rejects.toThrow();
  });
});
