import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// No DOM here: effects are collected while the page renders and run by hand.
const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, effects: [] as (() => void)[], revalidatePath: vi.fn() }));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (run: () => void) => void mocks.effects.push(run),
}));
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
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  return { requireCreator: async () => users.getUserByUsername("demo-full") };
});
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {} }) }));

import SettingsPage from "../src/app/dashboard/settings/page";
import { likeSupportAction, replyToSupportAction } from "../src/app/dashboard/support-actions";
import { SCHEMA, query } from "../src/lib/db";
import { seedDemoData } from "../src/lib/demo-seed";
import { REPLY_MAX_LENGTH } from "../src/lib/donations";

beforeAll(async () => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await seedDemoData();
});
afterAll(async () => {
  await mocks.db.close();
});
beforeEach(() => {
  mocks.revalidatePath.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("replying to and liking a message", () => {
  const GONE = { ok: false, error: "That message is no longer available." };
  const odd = [null, undefined, 5, true, {}, [], ["x"], new Date(0)] as never[];
  const support = async () =>
    (await query("SELECT d.id, d.reply, d.liked_at FROM donations d JOIN users u ON u.id = d.creator_id WHERE u.username = 'demo-full' AND d.status = 'paid' ORDER BY d.id LIMIT 1")).rows[0];

  it("refuses arguments of another type as it refuses a message that is gone, and changes nothing", async () => {
    const before = await support();
    const id = String(before.id);
    for (const value of odd) {
      expect(await replyToSupportAction(id, value)).toEqual(GONE);
      expect(await replyToSupportAction(value, "Thanks!")).toEqual(GONE);
      expect(await likeSupportAction(value, true)).toEqual(GONE);
      if (typeof value !== "boolean") expect(await likeSupportAction(id, value)).toEqual(GONE);
    }
    expect(await support()).toEqual(before);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("still replies, removes a reply and likes", async () => {
    const id = String((await support()).id);
    expect(await replyToSupportAction(id, "Thanks!")).toEqual({ ok: true });
    expect((await support()).reply).toBe("Thanks!");
    expect(await replyToSupportAction(id, "")).toEqual({ ok: true });
    expect((await support()).reply).toBeNull();
    expect(await likeSupportAction(id, true)).toEqual({ ok: true });
    expect((await support()).liked_at).not.toBeNull();
    expect(await likeSupportAction(id, false)).toEqual({ ok: true });
    expect((await support()).liked_at).toBeNull();
    expect(await replyToSupportAction("gone", "Thanks!")).toEqual(GONE);
    expect(await replyToSupportAction(id, "x".repeat(REPLY_MAX_LENGTH + 1))).toMatchObject({ error: expect.stringContaining("characters") });
  });
});

describe("the Page tab's address", () => {
  /** Opens the tab with this hash and returns the parts it scrolls to. */
  async function open(hash: string) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    mocks.effects = [];
    renderToStaticMarkup(await SettingsPage({ searchParams: Promise.resolve({}) }));
    const found: string[] = [];
    vi.stubGlobal("window", { location: { hash, href: `https://buymeatokens.test/dashboard/settings${hash}` }, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", { getElementById: (id: string) => ({ scrollIntoView: () => found.push(id) }) });
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => run());
    // Only the effects that read the address; the others need a browser.
    const reading = mocks.effects.filter((run) => String(run).includes("location.hash"));
    // The look's row, the page editor and the settings under it.
    expect(reading).toHaveLength(3);
    reading.forEach((run) => run());
    return found;
  }

  it.each(["#%", "#%zz", "#%E0%A4%A", "#project%", "#nope", ""])("ignores %j", async (hash) => {
    expect(await open(hash)).toEqual([]);
  });

  it("still opens the page's parts and the settings under it", async () => {
    expect(await open("#project")).toEqual(["project"]);
    expect(await open("#goal")).toEqual(["goal"]);
    expect(await open("#address")).toEqual(["address"]);
    expect(await open("#directory")).toEqual(["directory"]);
  });
});
