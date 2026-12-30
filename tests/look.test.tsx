import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A creator's own look: any colour they pick stays readable, only known values reach the page, and an admin can switch it off.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, userId: "maya", admin: false }));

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
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); },
  notFound: () => { throw new Error("404"); },
}));
vi.mock("../src/lib/access", async (importOriginal) => ({ ...(await importOriginal<typeof import("../src/lib/access")>()), isAdmin: () => mocks.admin }));
vi.mock("../src/lib/session", async () => {
  const { getUserById } = await import("../src/lib/users");
  const user = async () => {
    const found = await getUserById(mocks.userId);
    if (!found) throw new Error("not signed in");
    return found;
  };
  return { getCurrentUser: user, requireCreator: user };
});
vi.mock("../src/lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/github")>()),
  repoContributors: async () => null,
  repoStats: async () => null,
  topRepos: async () => [],
}));

import { setLookOffAction } from "../src/app/admin/actions";
import CreatorPage from "../src/app/[username]/page";
import { lookIntroSeenAction, setLookAction } from "../src/app/dashboard/actions";
import SettingsPage from "../src/app/dashboard/settings/page";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { contrast, lookCss, lookMoved, lookTokens, parseHex, parseLook, type Look } from "../src/lib/look";
import { PAGE_COLORS } from "../src/lib/palette";
import { getUserById } from "../src/lib/users";
import { SCHEMES, contrast as wcag, token, type Scheme } from "./fixtures/theme-colors";
import { visibleText } from "./visible-text";

describe("what a look may hold", () => {
  it("keeps known values and drops everything else", () => {
    expect(parseLook({ accent: "#ABC", background: "ff0000", background2: "#00ff00", surface: "#FFFFFF", font: "serif", corners: "round", shadows: "lifted", buttons: "default", shape: ["square"], goal: "#101a33", extra: 1 })).toEqual({
      accent: "#aabbcc", background: "#ff0000", background2: "#00ff00", surface: "#ffffff", font: "serif", corners: "round", shadows: "lifted", goal: "#101a33",
    });
    for (const bad of [null, undefined, "", "{", "[]", 5, {}, { accent: "red" }, { accent: "url(x)" }, { font: "Comic Sans" }, { corners: "default" }, { background2: "#000000" }]) {
      expect(parseLook(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(parseLook({ accent: "#000;}body{display:none", background: "#123456" })).toEqual({ background: "#123456" });
    expect(parseHex("#12345")).toBeNull();
  });

  it("only ever becomes plain colours in CSS", () => {
    const css = lookCss({ accent: "#ff0000", background: "#00ff00", background2: "#0000ff", surface: "#ffff00", title: "#ff00ff", goal: "#00ffff", button: "#808080", buttons: "outline" });
    const values = [...css.matchAll(/--color-[a-z0-9-]+:([^;}]+)/g)].map((m) => m[1]);
    expect(values.length).toBeGreaterThan(60);
    for (const value of values) expect(value).toMatch(/^#[0-9a-f]{6}$/);
    expect(css).not.toMatch(/[<>\\]|url|import/);
    expect(lookCss(null)).toBe("");
    expect(lookCss({ font: "mono" })).toBe("");
    // A button style without a colour changes the button and nothing else.
    expect(Object.keys(lookTokens({ buttons: "soft" }, "light"))).toEqual(["brand", "brand-hover", "on-brand"]);
  });
});

describe("the colours of a look", () => {
  // Every corner of the colour cube, its middles, and a few that are awkward: yellow, mid gray, brand colours.
  const steps = ["00", "80", "ff"];
  const COLORS = [...steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`))), "#ffd60a", "#777777", "#1c1c1e", "#e0245e", "#0a7d3c"];
  // For the pairs: the corners and the awkward ones, or it would be thousands of pages of colours.
  const PAIRS = COLORS.filter((hex) => !hex.includes("80"));

  it("start from the page's own", () => {
    for (const scheme of SCHEMES) {
      for (const [name, value] of Object.entries(PAGE_COLORS[scheme])) {
        const [key, inside] = name === "night-tile" ? ["tile", ".on-night" as const] : name === "night-track" ? ["track", ".on-night" as const] : [name, undefined];
        expect(value, `${scheme} ${name}`).toBe(token(key, scheme, inside));
      }
    }
  });

  function check(look: Look, scheme: Scheme) {
    const own = lookTokens(look, scheme);
    const at = (name: string) => own[name] ?? token(name, scheme);
    const low: string[] = [];
    const need = (fg: string, bg: string, ratio: number) => {
      const found = wcag(at(fg), at(bg));
      if (found < ratio) low.push(`${scheme} ${JSON.stringify(look)} ${fg} on ${bg}: ${found.toFixed(2)}`);
    };
    const grounds = ["paper", "surface", "tile", "lilac-soft", ...(own["paper-end"] ? ["paper-end"] : [])];
    for (const bg of grounds) for (const fg of ["ink", "muted", "prose", "accent-text"]) if (own[fg] || fg !== "prose") need(fg, bg, 4.5);
    need("placeholder", "surface", 4.5);
    need("ink", "lilac", 4.5);
    need("selected-text", "selected-bg", 4.5);
    need("muted", "selected-bg", 4.5);
    need("on-brand", "brand", 4.5);
    need("on-brand", "brand-hover", 4.5);
    need("on-primary", "primary", 4.5);
    need("on-fuel", "fuel", 4.5);
    if (own.title) for (const bg of ["paper", "surface", ...(own["paper-end"] ? ["paper-end"] : [])]) need("title", bg, 4.5);
    for (const fg of ["field-edge", "selected-edge", "focus"]) need(fg, "surface", 3);
    // The site's messages keep their colours, on the creator's surfaces.
    if (scheme === "dark") need("warning-text", "surface", 4.5);
    // The goal's card: white, gray and the accent on it and on its small tile, and the bar on its track.
    const inside = (name: string) => own[name] ?? PAGE_COLORS[scheme][name as "night"] ?? token("muted", scheme, ".on-night");
    for (const [fg, bg, ratio] of [["#ffffff", "night-tile", 4.5], [inside("night-muted"), "night", 4.5], [inside("fuel-text"), "night-tile", 4.5], [inside("fuel"), "night", 3], [inside("fuel"), "night-track", 3]] as const) {
      const found = wcag(fg, inside(bg));
      if (found < ratio) low.push(`${scheme} ${JSON.stringify(look)} ${fg} on ${bg}: ${found.toFixed(2)}`);
    }
    return low;
  }

  it.each(SCHEMES)("can all be read in the %s theme, one by one and in pairs", (scheme) => {
    const low = COLORS.flatMap((a) => [
      ...check({ accent: a }, scheme),
      ...check({ background: a }, scheme),
      ...check({ surface: a }, scheme),
      ...check({ goal: a }, scheme),
      ...check({ button: a }, scheme),
      ...check({ title: a }, scheme),
      ...(PAIRS.includes(a) ? PAIRS : []).flatMap((b) => [...check({ accent: a, surface: b }, scheme), ...check({ accent: a, background: b, background2: a }, scheme), ...check({ background: a, surface: b, title: b }, scheme), ...check({ button: a, surface: b, buttons: "soft" }, scheme), ...check({ button: a, surface: b, buttons: "outline" }, scheme), ...check({ accent: a, goal: b }, scheme)]),
    ]);
    expect(low).toEqual([]);
  });

  it("keep the site's error text readable on any card", () => {
    // red-700, which the light theme's danger-text points at (Tailwind's palette).
    for (const surface of COLORS) expect(contrast("#c10007", lookTokens({ surface }, "light").surface), surface).toBeGreaterThanOrEqual(4.5);
    for (const surface of COLORS) expect(contrast(token("danger-text", "dark"), lookTokens({ surface }, "dark").surface), surface).toBeGreaterThanOrEqual(4.5);
  });

  it("are left as picked wherever that can be read", () => {
    expect(lookTokens({ accent: "#ffd60a" }, "light")).toMatchObject({ brand: "#ffd60a", "on-brand": PAGE_COLORS.light.ink });
    expect(lookTokens({ background: "#e9ebfc" }, "light").paper).toBe("#e9ebfc");
    expect(lookTokens({ background: "#101a33" }, "dark").paper).toBe("#101a33");
    expect(lookMoved({ background: "#e9ebfc" }, "background", "light")).toBe(false);
    expect(lookMoved({ background: "#e9ebfc" }, "background", "dark")).toBe(true);
    expect(lookMoved({}, "surface", "dark")).toBe(false);
  });

  it("turn a black accent light in the dark theme, as the site's own buttons do", () => {
    const { brand, "on-brand": label } = lookTokens({ accent: PAGE_COLORS.light.ink }, "dark");
    expect(contrast(brand, PAGE_COLORS.dark.surface)).toBeGreaterThan(7);
    expect(label).toBe(PAGE_COLORS.light.ink);
  });
});

describe("a creator's look", () => {
  const page = async () => renderToStaticMarkup(await CreatorPage({ params: Promise.resolve({ username: "maya" }), searchParams: Promise.resolve({}) }));
  const settings = async () => visibleText(renderToStaticMarkup(await SettingsPage({ searchParams: Promise.resolve({}) })));
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  const LOOK: Look = { accent: "#ff5500", font: "mono", corners: "square", shape: "square" };

  beforeAll(async () => {
    mocks.db = new PGlite();
    await mocks.db.exec(SCHEMA);
    await mocks.db.exec(SCHEMA);
  });
  beforeEach(async () => {
    mocks.userId = "maya";
    mocks.admin = false;
    await mocks.db.exec("TRUNCATE users CASCADE");
    for (const id of ["maya", "boss"]) {
      await query(
        `INSERT INTO users (id, auth_id, login, username, display_name, project_name, paypal_email, setup_done_at, created_at, lifetime_free_granted_at, terms_version, terms_accepted_at, age_confirmed_at)
         VALUES (?, ?, ?, ?, ?, 'Tool', 'pay@example.com', 1, 1, 1, ?, 1, 1)`,
        [id, `github:${id}`, id, id, id, TERMS_VERSION],
      );
    }
  });
  afterAll(async () => { await mocks.db.close(); });

  it("is the site's own until something is picked", async () => {
    expect((await getUserById("maya"))?.look).toBeNull();
    expect(await page()).toContain('<div class="creator-look flex-1"><main');
    expect(await settings()).toContain("LookDefault");
  });

  it("is on the page from the first paint, around the page only, and goes with a reset", async () => {
    expect(await setLookAction(LOOK)).toEqual({ ok: true, look: LOOK });
    const html = await page();
    expect(html).toContain('<div class="creator-look flex-1" data-font="mono" data-corners="square" data-shape="square"><style>.creator-look{');
    expect(html).toContain("--color-brand:#ff5500");
    expect(html.indexOf("</header>")).toBeLessThan(html.indexOf("creator-look"));
    expect(html.indexOf("<footer")).toBeGreaterThan(html.indexOf("</main></div>"));
    expect(await settings()).toContain("LookYour own");

    expect(await setLookAction(null)).toEqual({ ok: true, look: null });
    expect(await page()).toContain('<div class="creator-look flex-1"><main');
  });

  it("is saved without anything invalid, by its own creator, with the current Terms", async () => {
    const hostile = { accent: "#000}</style><script>alert(1)</script>", background: "#123456", font: "x" } as unknown as Look;
    expect((await setLookAction(hostile)).look).toEqual({ background: "#123456" });
    expect((await getUserById("boss"))?.look).toBeNull();
    // Whatever got into the database, the page only takes what is valid.
    await query("UPDATE users SET look = ? WHERE id = 'maya'", ['{"accent":"red}</style><script>"}']);
    expect(await page()).not.toContain("<style>.creator-look");
    await query("UPDATE users SET terms_version = '2000-01-01' WHERE id = 'maya'");
    await expect(setLookAction(LOOK)).rejects.toThrow(/REDIRECT/);
    expect((await setLookAction(null)).ok).toBe(true);
  });

  it("is a premium feature: only early supporters can save one", async () => {
    await query("UPDATE users SET lifetime_free_granted_at = NULL WHERE id = 'maya'");
    expect(await setLookAction(LOOK)).toEqual({ ok: false, look: null });
    expect((await getUserById("maya"))?.look).toBeNull();
    expect(await settings()).toContain("LookPremium");
    expect((await setLookAction(null)).ok).toBe(true);
  });

  it("remembers that the creator read about premium, once", async () => {
    expect((await getUserById("maya"))?.lookIntroAt).toBeNull();
    await lookIntroSeenAction();
    const seen = (await getUserById("maya"))?.lookIntroAt;
    expect(seen).toBeTypeOf("number");
    await Promise.all([lookIntroSeenAction(), lookIntroSeenAction()]);
    expect((await getUserById("maya"))?.lookIntroAt).toBe(seen);
    expect((await getUserById("boss"))?.lookIntroAt).toBeNull();
  });

  it("can be switched off and on by an admin, with a record, and is kept", async () => {
    await setLookAction(LOOK);
    mocks.userId = "boss";
    await expect(setLookOffAction({}, form({ userId: "maya", off: "1", reason: "x" }))).rejects.toThrow("404");
    mocks.admin = true;
    expect((await setLookOffAction({}, form({ userId: "maya", off: "1", reason: " " }))).error).toContain("reason");
    expect((await setLookOffAction({}, form({ userId: "boss", off: "1", reason: "Nothing there" }))).error).toBeTruthy();
    expect((await setLookOffAction({}, form({ userId: "maya", off: "1", reason: "Looks like a bank" }))).message).toBeTruthy();
    expect((await setLookOffAction({}, form({ userId: "maya", off: "1", reason: "Again" }))).error).toBeTruthy();
    expect(await page()).not.toContain("--color-brand:#ff5500");

    mocks.userId = "maya";
    expect(await settings()).toContain("Switched off by us");
    // Saving another look doesn't bring it back.
    await setLookAction({ accent: "#00aa55" });
    expect(await page()).not.toContain("--color-brand");

    mocks.userId = "boss";
    expect((await setLookOffAction({}, form({ userId: "maya" }))).message).toBeTruthy();
    expect(await page()).toContain("--color-brand:");
    const { rows } = await query("SELECT action, reason FROM admin_actions ORDER BY created_at, action");
    expect(rows.map((r) => r.action).sort()).toEqual(["look_off", "look_on"]);
  });
});
