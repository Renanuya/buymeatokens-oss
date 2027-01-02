import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A creator can pick the three amounts on their support card. Everyone else's card stays as it was.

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
import { setSupportAmountsAction } from "../src/app/dashboard/actions";
import SettingsPage from "../src/app/dashboard/settings/page";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { MAX_SUPPORT_UNITS, parseSupportAmounts } from "../src/lib/pricing";
import { getUserById } from "../src/lib/users";
import { visibleText } from "./visible-text";

const creator = (id: string) =>
  query(
    `INSERT INTO users (id, auth_id, username, display_name, paypal_email, setup_done_at, created_at, terms_version, terms_accepted_at, age_confirmed_at)
     VALUES (?, ?, ?, ?, 'pay@example.com', 1, 1, ?, 1, 1)`,
    [id, `github:${id}`, id, id, TERMS_VERSION],
  );
const page = async (id: string) =>
  renderToStaticMarkup(await CreatorPage({ params: Promise.resolve({ username: id }), searchParams: Promise.resolve({}) }));
const settings = async () => visibleText(renderToStaticMarkup(await SettingsPage({ searchParams: Promise.resolve({}) })));
const tiles = (html: string) => [...html.matchAll(/data-units="(\d+)"/g)].map((m) => Number(m[1]));
const saved = async (id: string) => (await getUserById(id))?.supportAmounts;

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA);
});
beforeEach(async () => {
  mocks.userId = "maya";
  await mocks.db.exec("TRUNCATE users CASCADE");
  await creator("maya");
  await creator("other");
});
afterAll(async () => {
  await mocks.db.close();
});

describe("parseSupportAmounts", () => {
  it("takes three different payable amounts and puts the smallest first", () => {
    expect(parseSupportAmounts(["100", " 5 ", "50"])).toEqual([5, 50, 100]);
    expect(parseSupportAmounts(["1", "2", String(MAX_SUPPORT_UNITS)])).toEqual([1, 2, MAX_SUPPORT_UNITS]);
  });

  it.each([
    { input: ["5", "50"] },
    { input: ["5", "50", "100", "200"] },
    { input: ["5", "5", "100"] },
    { input: ["5", "05", "100"] },
    { input: ["0", "50", "100"] },
    { input: ["5", "", "100"] },
    { input: ["5", "10.5", "100"] },
    { input: ["5", "-10", "100"] },
    { input: ["5", "50", String(MAX_SUPPORT_UNITS + 1)] },
    { input: "5,50,100" },
    { input: null },
  ])("refuses $input", ({ input }) => {
    expect(parseSupportAmounts(input)).toBeNull();
  });
});

describe("the support amounts", () => {
  it("are $5, $10 and $25 until the creator picks their own", async () => {
    expect(await saved("maya")).toBeNull();
    const html = await page("maya");
    expect(tiles(html)).toEqual([5, 10, 25]);
    expect(html).toContain('placeholder="Other"');
    expect(await settings()).toContain("$5 · $10 · $25");
  });

  it("show on the creator's own page only, with the smallest picked and ready to pay", async () => {
    expect(await setSupportAmountsAction(["100", "20", "50"])).toEqual({ amounts: [20, 50, 100] });
    const html = await page("maya");
    expect(tiles(html)).toEqual([20, 50, 100]);
    expect(html).toMatch(/data-units="20" aria-pressed="true"/);
    expect(html).toMatch(/name="units" value="20"/);
    expect(html).toContain('placeholder="Other"');
    expect(tiles(await page("other"))).toEqual([5, 10, 25]);
    expect(await settings()).toContain("$20 · $50 · $100");
  });

  it("keep what was saved when the new ones can't be paid", async () => {
    await setSupportAmountsAction(["5", "50", "100"]);
    expect(await setSupportAmountsAction(["5", "50", "501"])).toEqual({ error: "Enter three different whole amounts from $1 to $500." });
    expect(await setSupportAmountsAction("5,6,7" as unknown as string[])).toHaveProperty("error");
    expect(await saved("maya")).toEqual([5, 50, 100]);
  });

  it("go back to the site's own, also when those are typed by hand", async () => {
    for (const back of [null, ["5", "10", "25"]]) {
      await setSupportAmountsAction(["5", "50", "100"]);
      expect(await setSupportAmountsAction(back)).toEqual({ amounts: [5, 10, 25] });
      expect(await saved("maya")).toBeNull();
    }
  });

  it("need a signed-in creator who accepted the current Terms", async () => {
    await query("UPDATE users SET terms_version = '2000-01-01' WHERE id = 'maya'");
    await expect(setSupportAmountsAction(["5", "50", "100"])).rejects.toThrow(/REDIRECT/);
    mocks.userId = "nobody";
    await expect(setSupportAmountsAction(["5", "50", "100"])).rejects.toThrow("not signed in");
    expect(await saved("maya")).toBeNull();
  });
});
