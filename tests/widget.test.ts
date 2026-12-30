import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/lib/badge";
import { BADGE_THEMES } from "../src/lib/badge-options";
import { token } from "./fixtures/theme-colors";

// public/widget.js runs on other people's sites, so it can't read the site's CSS and writes its values out. These tests
// compare them with the design system.

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const widget = source("public/widget.js");
const globals = source("src/app/globals.css");

/** Runs the script on a made-up page and returns the CSS it writes. */
function widgetCss(attributes: Record<string, string>): string {
  const created: { tag: string; textContent: string }[] = [];
  const element = (tag: string) => {
    const el = { tag, textContent: "", setAttribute() {}, appendChild() {}, attachShadow: () => element("shadow") };
    created.push(el);
    return el;
  };
  const document = {
    currentScript: {
      src: "https://buymeatokens.com/widget.js",
      getAttribute: (name: string) => ({ "data-user": "maya", ...attributes })[name] ?? null,
      parentNode: { insertBefore() {} },
    },
    createElement: element,
    createElementNS: (_: string, tag: string) => element(tag),
    querySelector: () => null,
    body: element("body"),
  };
  new Function("document", "window", widget)(document, {});
  return created.find((el) => el.tag === "style")!.textContent;
}

/** What Button's CSS says, such as `min-h-12` in .btn-lg, in px. */
function buttonStep(rule: string, utility: string): number {
  const applied = globals.match(new RegExp(`\\.${rule} \\{\\s*@apply ([^;]+);`))![1];
  return Number(applied.match(new RegExp(`(?:^|\\s)${utility}-(\\d+)(?=\\s|$)`))![1]) * 4;
}
/** Two notations of the same shadow or colour. */
const compact = (css: string) => css.replace(/\s/g, "").replace(/\b0\./g, ".");

describe("the website button", () => {
  it.each(["inline", "floating"])("has the size of the site's main button when it is %s", (mode) => {
    const css = widgetCss({ "data-mode": mode });
    expect(css).toContain(`height:${buttonStep("btn-lg", "min-h")}px;padding:0 ${buttonStep("btn-lg", "px")}px 0 12px`);
    expect(css).toContain(`gap:${buttonStep("btn-dark", "gap")}px`);
    expect(globals.match(/\.btn-dark \{\s*@apply ([^;]+);/)![1]).toContain("text-sm font-semibold");
    expect(css).toContain("font:600 14px/20px Inter,");
    expect(css).not.toContain("letter-spacing");
    // The logo's size in the site's header.
    expect(css).toContain("svg{display:block;width:24px;height:24px;");
  });

  it("has the site's focus ring and, when it floats, the shadow of its menus", () => {
    expect(widgetCss({})).toContain(`outline:2px solid ${token("focus", "light")};outline-offset:2px`);
    const shadow = globals.match(/--shadow-menu: ([^;]+);/)![1];
    expect(compact(widgetCss({}))).toContain(compact(shadow));
    expect(compact(widgetCss({ "data-mode": "inline" }))).not.toContain(compact(shadow));
  });

  it.each(BADGE_THEMES)("has the README badge's %s colours", (theme) => {
    const { bg, fg, edge, edgeOpacity } = THEMES[theme];
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(edge.slice(i, i + 2), 16));
    const css = compact(widgetCss({ "data-theme": theme }));
    expect(css).toContain(`background:${bg};color:${fg};`);
    expect(css).toContain(compact(`inset 0 0 0 1px rgba(${r},${g},${b},${edgeOpacity})`));
  });
});
