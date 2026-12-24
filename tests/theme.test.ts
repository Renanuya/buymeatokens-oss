import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { compile } from "tailwindcss";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readTheme, selectTheme, THEME_KEY, THEME_SCRIPT, toggleTheme } from "../src/lib/theme";
import { contrast, SCHEMES, token } from "./fixtures/theme-colors";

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

describe("the theme button", () => {
  it.each([[true, "light"], [false, "dark"]] as const)("flips the look and then follows the device again (dark device: %s)", (darkDevice, other) => {
    const dataset: Record<string, string> = {};
    const storage = new Map<string, string>();
    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("color-scheme") && darkDevice }));
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });

    toggleTheme();
    expect(readTheme()).toBe(other);
    expect(storage.get(THEME_KEY)).toBe(other);

    toggleTheme();
    expect(readTheme()).toBe("system");
    expect(storage.has(THEME_KEY)).toBe(false);
  });
});

describe("the dark theme", () => {
  it("shows quiet boxes, and the picked piece on them, inside cards and menus", () => {
    for (const under of ["surface", "raised"]) expect(contrast(token("tile", "dark"), token(under, "dark")), under).toBeGreaterThan(1.05);
    expect(contrast(token("tile-active", "dark"), token("tile", "dark"))).toBeGreaterThan(1.2);
  });

  it("gives the coin a gray edge", () => {
    const coin = readFileSync("src/components/flippable-token.module.css", "utf8");
    const edges = [...coin.matchAll(/background-color: light-dark\(hsl\(.+?\), hsl\(\d+ (\d+)% /g)];
    expect(edges.map(([, saturation]) => saturation)).toEqual(["0", "0"]);
    expect(token("coin-rim", "dark")).toMatch(/^#(..)\1\1$/);
  });
});

describe("both themes", () => {
  it.each(SCHEMES)("keep muted text readable on a quiet box (%s)", (scheme) => {
    expect(contrast(token("muted", scheme), token("tile", scheme))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCHEMES)("tell what is being built now from what has shipped on the roadmap (%s)", (scheme) => {
    expect(token("chart-current", scheme)).not.toBe(token("chart-fill", scheme));
  });
});

describe("light pieces inside the dark theme", () => {
  const css = readFileSync("src/app/theme.css", "utf8");
  const piece = css.match(/\n\.preview-light \{([^}]*)\}/)?.[1] ?? "";
  const repeated = [...piece.matchAll(/--color-([a-z-]+): (#[0-9a-f]+);/g)].map(([, name, value]) => ({ name, value }));

  it("repeat the light theme's own values", () => {
    expect(repeated.length).toBeGreaterThan(0);
    for (const { name, value } of repeated) expect(css, name).toContain(`--color-${name}: light-dark(${value}, `);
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

  it("leaves the hover color and the demo's typing border to show", () => {
    const css = readFileSync("src/app/theme.css", "utf8");
    // These rules are unlayered, so anything they set beats the utilities on the element.
    // An unselected method keeps its utilities, so hover:text-ink works; only the selected one is styled here.
    expect(css).not.toMatch(/\n\.support-card-method \{/);
    expect(css).toMatch(/\.support-card-field\.border-focus \{\s+@variant dark-theme \{\s+border-color: var\(--color-focus\);/);
  });

  it.each(["support-form", "usdc-pay"])("gives the pay button of %s the same look", (file) => {
    expect(readFileSync(`src/app/[username]/${file}.tsx`, "utf8")).toContain('"support-card-pay btn-iris ');
  });
});
