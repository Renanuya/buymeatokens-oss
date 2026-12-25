import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { compile } from "tailwindcss";
import { beforeAll, describe, expect, it } from "vitest";

// What globals.css becomes, for rules every button, field and page of text shares.

const source = readFileSync("src/app/globals.css", "utf8");
let css = "";

beforeAll(async () => {
  const require = createRequire(import.meta.url);
  const compiled = await compile(source, {
    base: resolve("src/app"),
    loadStylesheet: async (id, base) => {
      const path = id === "tailwindcss" ? require.resolve("tailwindcss/index.css") : resolve(base, id);
      return { path, base: dirname(path), content: readFileSync(path, "utf8") };
    },
  });
  css = compiled.build(["big-text:flex-wrap"]).replace(/\s+/g, " ");
});

/** One class with everything nested in it. */
function rule(selector: string) {
  const start = css.indexOf(` ${selector} {`);
  if (start < 0) throw new Error(`No rule for ${selector}`);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && !--depth) return css.slice(start, i + 1);
  }
  throw new Error(`${selector} never ends`);
}

describe("shared button styles", () => {
  it.each(["dark", "iris", "line", "ghost", "danger", "on-dark"])("draws a ring with a gap around a focused btn-%s", (look) => {
    const button = rule(`.btn-${look}`);
    expect(button).toMatch(/&:focus-visible \{ outline-offset: 2px;/);
    expect(button).toMatch(/&:focus-visible \{ outline-color: var\(--color-focus\);/);
  });

  it.each(["dark", "iris", "line", "ghost", "danger"])("leaves a disabled btn-%s still, and fades it only when it isn't working", (look) => {
    const button = rule(`.btn-${look}`);
    const hovers = [...button.matchAll(/&:hover/g)];
    expect(hovers.length).toBeGreaterThan(0);
    for (const { index } of hovers) expect(button.slice(0, index)).toMatch(/&:not\(\*?:disabled\) \{ $/);
    expect(button.split("opacity: 40%")).toHaveLength(2);
    expect(button.split("opacity: 40%")[0]).toMatch(/&:disabled \{ &:not\(\*?\[aria-busy="true"\]\) \{ $/);
  });
});

describe("the browser's text size", () => {
  it("reaches the named sizes, the blog and the legal pages, with nothing changed at 16px", () => {
    const px = (name: string) => Number(source.match(new RegExp(`--text-${name}: ([\\d.]+)rem;`))?.[1]) * 16;
    expect(["2xs", "note", "lead", "title"].map(px)).toEqual([11, 13, 15, 28]);
    const fixed = [...source.split("@media print")[0].matchAll(/font-size: [\d.]+px/g)].map(([size]) => size);
    expect(fixed).toEqual([]);
  });

  it("stacks rows only on a screen narrower than any phone at the normal size", () => {
    expect(css).toContain("@media (width < 17.5rem) { .big-text\\:flex-wrap { flex-wrap: wrap; }");
  });
});
