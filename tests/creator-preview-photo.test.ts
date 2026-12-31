import { PGlite } from "@electric-sql/pglite";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Whose photo a creator's link preview shows: the uploaded one, else the GitHub one, else their initials.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite }));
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

import Image from "../src/app/[username]/opengraph-image";
import { saveAvatar } from "../src/lib/avatars";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { PALETTE } from "../src/lib/palette";

const RED = [204, 51, 51];
const photo = () => sharp({ create: { width: 512, height: 512, channels: 3, background: "#cc3333" } });
const github = vi.fn();

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
afterAll(async () => {
  await mocks.db.close();
});
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users CASCADE");
  await query(
    `INSERT INTO users (id, auth_id, login, display_name, username, created_at, terms_version, terms_accepted_at, age_confirmed_at)
     VALUES ('maker', 'github:42', 'maker', 'Maker', 'maker', 1, ?, 1, 1)`,
    [TERMS_VERSION],
  );
  const real = globalThis.fetch;
  github.mockReset();
  // The renderer loads its own files with fetch too; only requests to the web are the avatar's.
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => (/^https?:/.test(String(input)) ? github(String(input)) : real(input, init)));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** The colour in the middle of the avatar, and how long caches may keep the picture. */
async function preview() {
  const res = await Image({ params: Promise.resolve({ username: "maker" }) });
  const pixel = await sharp(Buffer.from(await res.arrayBuffer()))
    .extract({ left: 90, top: 315, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer();
  return { pixel: [...pixel], cache: res.headers.get("cache-control") };
}
const isRed = (pixel: number[]) => pixel.every((value, i) => Math.abs(value - RED[i]) <= 4);

describe("the photo in a creator's link preview", () => {
  it.each(["png", "jpeg", "webp"] as const)("shows an uploaded %s, kept by caches no longer than the photo", async (type) => {
    await saveAvatar("maker", await photo()[type]().toBuffer());
    const { pixel, cache } = await preview();
    expect(isRed(pixel), String(pixel)).toBe(true);
    expect(cache).toBe("public, max-age=60, s-maxage=300");
    expect(github).not.toHaveBeenCalled();
  });

  it("still shows the GitHub photo", async () => {
    github.mockResolvedValue(new Response(new Uint8Array(await photo().png().toBuffer()), { headers: { "Content-Type": "image/png" } }));
    await query("UPDATE users SET avatar_url = ? WHERE id = 'maker'", ["https://avatars.githubusercontent.com/u/42?v=4"]);
    const { pixel, cache } = await preview();
    expect(isRed(pixel), String(pixel)).toBe(true);
    expect(cache).toContain("s-maxage=3600");
    expect(github).toHaveBeenCalledWith("https://avatars.githubusercontent.com/u/42?v=4&s=296");
  });

  it("shows initials without a photo or for one that can't be read, and never fetches another host", async () => {
    expect(isRed((await preview()).pixel)).toBe(false);
    await saveAvatar("maker", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]));
    expect(isRed((await preview()).pixel)).toBe(false);
    await query("UPDATE users SET avatar_url = 'https://example.com/me.png' WHERE id = 'maker'");
    expect(isRed((await preview()).pixel)).toBe(false);
    expect(github).not.toHaveBeenCalled();
  });
});

describe("the goal bar in a creator's link preview", () => {
  /** The colour at the left end of the bar, where the 3% minimum is drawn. */
  async function barStart() {
    const res = await Image({ params: Promise.resolve({ username: "maker" }) });
    const pixel = await sharp(Buffer.from(await res.arrayBuffer()))
      .extract({ left: 80, top: 547, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer();
    return `#${pixel.toString("hex")}`;
  }

  // Goals and support are in millions of tokens.
  beforeEach(async () => {
    await query("UPDATE users SET goal_units = 1000, goal_started_at = 1 WHERE id = 'maker'");
  });

  it("is empty when nothing has been raised", async () => {
    expect(await barStart()).toBe(PALETTE.light["lilac-soft"]);
  });

  it("shows the small minimum for a little support, even when it rounds to 0%", async () => {
    await query(
      `INSERT INTO donations (id, creator_id, stripe_mode, stripe_session_id, units, amount_cents, supporter_name, message, status, method, created_at, paid_at)
       VALUES ('d1', 'maker', 'live', 'cs_1', 1, 100, 'Ada', '', 'paid', 'stripe', 2, 2)`,
    );
    expect(await barStart()).toBe(PALETTE.light.iris);
  });
});
