import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { compile } from "tailwindcss";
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentLook, pickLook, readTheme, selectTheme, subscribeToTheme, THEME_KEY, THEME_SCRIPT } from "../src/lib/theme";
import { contrast, darkCardBackground, SCHEMES, token } from "./fixtures/theme-colors";

afterEach(() => vi.unstubAllGlobals());

describe("theme before hydration", () => {
  it.each(["light", "dark"])("applies a saved %s preference", (theme) => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: (key: string) => key === THEME_KEY ? theme : null },
    });
    expect(dataset).toEqual({ theme });
  });

  it.each([null, "system", "invalid"])("lets CSS follow the system with a %s preference", (theme) => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, { document: { documentElement: { dataset } }, localStorage: { getItem: () => theme } });
    expect(dataset).toEqual({});
  });

  it("keeps system mode when storage is blocked", () => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: () => { throw new Error("Access denied"); } },
    });
    expect(dataset).toEqual({});
  });
});

describe("theme selection", () => {
  it("returns to the system preference after an explicit choice", () => {
    const dataset: Record<string, string> = {};
    const storage = new Map<string, string>();
    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });

    expect(readTheme()).toBe("system");
    selectTheme("dark");
    expect(readTheme()).toBe("dark");
    expect(storage.get(THEME_KEY)).toBe("dark");

    selectTheme("system");
    expect(readTheme()).toBe("system");
    expect(dataset).not.toHaveProperty("theme");
    expect(storage.has(THEME_KEY)).toBe(false);
  });
});

describe("the theme switch", () => {
  it.each([[true, "light"], [false, "dark"]] as const)("follows the device until another look is picked, and again after going back (dark device: %s)", (darkDevice, other) => {
    const own = darkDevice ? "dark" : "light";
    const dataset: Record<string, string> = {};
    const storage = new Map<string, string>();
    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("color-scheme") && darkDevice }));
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });

    expect(currentLook()).toBe(own);
    pickLook(own);
    expect(storage.has(THEME_KEY)).toBe(false);

    pickLook(other);
    expect(currentLook()).toBe(other);
    expect(storage.get(THEME_KEY)).toBe(other);

    pickLook(own);
    expect(currentLook()).toBe(own);
    expect(readTheme()).toBe("system");
    expect(storage.has(THEME_KEY)).toBe(false);
  });

  it("hears about a pick and about the device changing", () => {
    const device = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("matchMedia", () => device);
    vi.stubGlobal("localStorage", { setItem: () => {}, removeItem: () => {} });
    const notify = vi.fn();
    const stop = subscribeToTheme(notify);
    pickLook("dark");
    expect(notify).toHaveBeenCalledTimes(1);
    device.dispatchEvent(new Event("change"));
    expect(notify).toHaveBeenCalledTimes(2);
    stop();
    device.dispatchEvent(new Event("change"));
    expect(notify).toHaveBeenCalledTimes(2);
  });
});

describe("the dark theme", () => {
  it("shows quiet boxes, and the picked piece on them, inside cards and menus", () => {
    for (const under of ["surface", "raised"]) expect(contrast(token("tile", "dark"), token(under, "dark")), under).toBeGreaterThan(1.05);
    expect(contrast(token("tile-active", "dark"), token("tile", "dark"))).toBeGreaterThan(1.2);
  });

  it("tells a card from the page by its fill", () => {
    expect(contrast(token("surface", "dark"), token("paper", "dark"))).toBeGreaterThan(1.04);
  });

  // The homepage demo is the lighter of the two cards.
  it.each([["a creator's page", token("surface", "dark")], ["the homepage", darkCardBackground("bg-night .support-card-surface")]])("shows the fields and the picked amount of the payment card on %s", (_, under) => {
    expect(contrast(token("field-edge", "dark"), under)).toBeGreaterThanOrEqual(3);
    expect(contrast(token("selected-edge", "dark"), under)).toBeGreaterThanOrEqual(3);
    expect(contrast(darkCardBackground("support-card-tile:not(.support-card-tile-selected)"), under)).toBeGreaterThan(1.05);
    expect(contrast(token("muted", "dark"), under)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives the coin a gray edge", () => {
    const coin = readFileSync("src/components/flippable-token.module.css", "utf8");
    const edges = [...coin.matchAll(/background-color: light-dark\(hsl\(.+?\), hsl\(\d+ (\d+)% /g)];
    expect(edges.map(([, saturation]) => saturation)).toEqual(["0", "0"]);
    expect(token("coin-rim", "dark")).toMatch(/^#(..)\1\1$/);
  });
});

describe("the light theme", () => {
  it("has no pure white surface, and still tells a card from the page", () => {
    for (const name of ["paper", "surface", "raised", "tile", "tile-active", "track"]) expect(token(name, "light"), name).not.toBe("#ffffff");
    expect(contrast(token("surface", "light"), token("paper", "light"))).toBeGreaterThan(1.1);
  });

  // The page is most of the screen, so its own glare is what people notice (the owner asked for this twice).
  it("keeps the page and the cards clearly off white, on the home page too", () => {
    expect(contrast("#ffffff", token("paper", "light"))).toBeGreaterThan(1.2);
    expect(contrast("#ffffff", token("surface", "light"))).toBeGreaterThan(1.08);
    for (const file of ["app/page.tsx", "components/home-hero.tsx"]) {
      expect(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8")).not.toMatch(/<(main|section) className="[^"]*bg-surface/);
    }
  });

  it("leaves no edge around overlapping pictures in the hero", () => {
    expect(readFileSync("src/components/start-cta.tsx", "utf8")).toContain("ring-paper");
  });
});

describe("both themes", () => {
  // WCAG AA: 4.5:1 for text, 3:1 for what shows where a control is.
  const readable: [string, string[]][] = [
    ["ink", ["paper", "surface", "raised", "tile", "track", "lilac", "lilac-soft"]],
    ["muted", ["paper", "surface", "raised", "tile", "track", "lilac", "lilac-soft"]],
    ["placeholder", ["paper", "surface", "lilac-soft"]],
    ["accent-text", ["paper", "surface", "raised", "tile", "lilac-soft"]],
    ["link-hover", ["paper", "surface"]],
    ["selected-text", ["selected-bg"]],
    ["ink", ["selected-bg"]],
    ["muted", ["selected-bg"]],
    ["on-primary", ["primary", "primary-hover"]],
    ["on-action", ["action", "action-hover"]],
  ];
  const visible: [string, string[]][] = [
    ["field-edge", ["paper", "surface"]],
    ["field-hover-edge", ["paper", "surface"]],
    ["button-edge", ["paper", "surface", "raised"]],
    ["button-hover-edge", ["paper", "surface", "raised"]],
    ["action", ["track"]],
    ["switch-on", ["surface"]],
    ["switch-off", ["surface"]],
    ["selected-edge", ["paper", "surface", "raised", "track", "selected-bg"]],
    ["focus", ["paper", "surface", "raised", "track"]],
  ];
  // A design choice: 3:1 outlines made the calm pages look like a wireframe. A button is known by its text; a
  // field has only its edge, so that one keeps to 3:1.
  const SOFT: Record<string, number> = { "button-edge": 1.45 };
  const pairs = (list: [string, string[]][]) => SCHEMES.flatMap((scheme) => list.flatMap(([name, under]) => under.map((bg) => [name, bg, scheme] as const)));

  it.each(pairs(readable))("%s text reads on %s (%s)", (name, bg, scheme) => {
    expect(contrast(token(name, scheme), token(bg, scheme))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pairs(visible))("%s can be seen on %s (%s)", (name, bg, scheme) => {
    expect(contrast(token(name, scheme), token(bg, scheme))).toBeGreaterThanOrEqual(SOFT[name] ?? 3);
  });

  it.each(SCHEMES)("a switch shows its thumb, on and off (%s)", (scheme) => {
    expect(contrast(token("switch-thumb", scheme), token("switch-off", scheme))).toBeGreaterThanOrEqual(3);
    expect(contrast(token("switch-on-thumb", scheme), token("switch-on", scheme))).toBeGreaterThanOrEqual(3);
  });

  it.each(SCHEMES)("show the box around tabs on the page and on a card, with readable options (%s)", (scheme) => {
    for (const under of ["paper", "surface"]) expect(contrast(token("track", scheme), token(under, scheme)), under).toBeGreaterThan(1.1);
    expect(contrast(token("tile-active", scheme), token("track", scheme))).toBeGreaterThan(1.2);
    expect(contrast(token("muted", scheme), token("track", scheme))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCHEMES)("keep muted text readable on a quiet box (%s)", (scheme) => {
    expect(contrast(token("muted", scheme), token("tile", scheme))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("light pieces inside the dark theme", () => {
  const css = readFileSync("src/app/theme.css", "utf8");
  const piece = css.match(/\n\.preview-light \{([^}]*)\}/)?.[1] ?? "";
  const repeated = [...piece.matchAll(/--color-([a-z-]+): (#[0-9a-f]+);/g)].map(([, name, value]) => ({ name, value }));

  // GitHub's README and a stream alert stay truly white, with their own neutral grays, while the site's surfaces are softer.
  const white = { paper: "#f5f5f7", surface: "#fff", tile: "#f5f5f7", "tile-active": "#fff", line: "#e3e3e8" } as Record<string, string>;

  it("stay white, and repeat the light theme's own values for everything else", () => {
    expect(repeated.map((r) => r.name)).toEqual(expect.arrayContaining([...Object.keys(white), "ink", "muted", "accent-text"]));
    for (const { name, value } of repeated) {
      if (name in white) expect(value, name).toBe(white[name]);
      else expect(css, name).toContain(`--color-${name}: light-dark(${value}, `);
    }
  });

  // The preview's copy button comes from ui/copy-button.
  it.each(["readme-preview", "copy-field", "ui/copy-button", "stream-alert"])("repeat every token that %s uses", (file) => {
    const classes = readFileSync(`src/components/${file}.tsx`, "utf8").matchAll(/\b(?:bg|border|text)-([a-z]+(?:-[a-z]+)*)/g);
    const used = new Set([...classes].map((m) => m[1]).filter((name) => css.includes(`--color-${name}: light-dark(`)));
    expect(used.size).toBeGreaterThan(0);
    expect(repeated.map((r) => r.name)).toEqual(expect.arrayContaining([...used]));
  });
});

describe("payment card in the dark theme", () => {
  it("gets the same styles from a dark system setting as from picking Dark", async () => {
    const css = (await compile(readFileSync("src/app/theme.css", "utf8"))).build([]).replace(/\s+/g, " ");
    const cardRules = (start: string) =>
      css.split(start).filter((rule) => rule.startsWith(" .support-card-")).map((rule) => rule.slice(0, rule.indexOf("}")));

    const picked = cardRules('html[data-theme="dark"]');
    expect(picked.length).toBeGreaterThan(0);
    expect(cardRules("@media (prefers-color-scheme: dark) { html:not([data-theme])")).toEqual(picked);
  });

  it("leaves the fields, the methods and the pay button to the shared parts", () => {
    // These rules are unlayered, so anything they set beats the utilities on the element: hover:text-ink on a method, the border of a field that is typed in.
    expect(readFileSync("src/app/theme.css", "utf8")).not.toMatch(/\.support-card-(method|field|pay)/);
  });

  it.each(["support-form", "usdc-pay"])("gives the pay button of %s the same look", (file) => {
    expect(readFileSync(`src/app/[username]/${file}.tsx`, "utf8")).toMatch(/look="brand" size="xl"|size="xl" look="brand"/);
  });
});

describe("cards that are dark in both themes", () => {
  const night = (name: string, scheme: (typeof SCHEMES)[number]) => token(name, scheme, ".on-night");

  it.each(SCHEMES)("keep their text readable and their controls visible (%s)", (scheme) => {
    const card = token("night", scheme);
    for (const name of ["ink", "muted", "accent-text", "link-hover"]) {
      for (const under of [card, night("tile", scheme)]) expect(contrast(night(name, scheme), under), name).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(night("on-action", scheme), night("action", scheme))).toBeGreaterThanOrEqual(4.5);
    for (const name of ["button-edge", "selected-edge", "focus"]) expect(contrast(night(name, scheme), card), name).toBeGreaterThanOrEqual(3);
    // A label, and an empty bar of a chart.
    expect(contrast(night("tile", scheme), card)).toBeGreaterThan(1.1);
    expect(contrast(night("tile-active", scheme), card)).toBeGreaterThan(1.2);
  });

  it("set every token a part inside them could take in its light value", () => {
    // Left out: what is only used on whole pages and forms, brand marks, and the red and yellow of errors.
    const elsewhere = /^(paper|raised|raised-edge|night|code|placeholder|list-marker|selection|field-|on-fuel|fuel|coin-|selected-bg|selected-text|switch-|scrim|paypal-mark|usdc-mark|stripe-mark|danger-|dot-|success-icon|warning-)/;
    const css = readFileSync("src/app/theme.css", "utf8");
    const scope = css.match(/\n\.on-night \{([^}]*)\}/)?.[1] ?? "";
    const themed = [...css.matchAll(/^  --color-([a-z-]+): light-dark\(/gm)].map(([, name]) => name).filter((name) => !elsewhere.test(name));
    expect(themed.filter((name) => !scope.includes(`--color-${name}:`))).toEqual([]);
  });
});
