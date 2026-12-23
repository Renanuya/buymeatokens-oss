import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/[username]/actions", () => ({ startCheckout: vi.fn(), startPaypal: vi.fn() }));

import { SupportForm } from "../src/app/[username]/support-form";
import { BundleOptions } from "../src/components/bundle-options";
import { contrast, darkCardBackground, SCHEMES, token } from "./fixtures/theme-colors";

// Normal-size text must reach 4.5:1 (WCAG AA) on the background it is really drawn on. Colors come from the
// tokens in theme.css, so changing a token or a class that points at one is caught here.
const css = readFileSync(fileURLToPath(new URL("../src/app/globals.css", import.meta.url)), "utf8");

const linkColor = (selector: string) => {
  const rule = css.match(new RegExp(`^\\${selector} a ` + String.raw`\{ color: var\(--color-([a-z-]+)\)`, "m"));
  if (!rule) throw new Error(`No link color rule for ${selector}`);
  return rule[1];
};

const props = { username: "demo", displayName: "Demo", avatarUrl: null, cardEnabled: true, paypalEnabled: false, usdcAddress: null, disabledReason: null };

describe("selected bundle tile subtitle", () => {
  const bundles = renderToStaticMarkup(<BundleOptions value={1} onChange={() => {}} />);
  const form = renderToStaticMarkup(<SupportForm {...props} />);
  // The selected tile is bg-lilac-soft; read the subtitle's color class from what is really rendered.
  const colorOf = (html: string, pattern: RegExp) => html.match(pattern)?.[1] ?? "missing";

  it.each([
    ["BundleOptions", colorOf(bundles, /class="block text-\[11px\][^"]*? text-([a-z-]+)">AI tokens/)],
    ["SupportForm", colorOf(form, /class="mt-1 text-\[11px\] font-medium text-([a-z-]+)"/)],
  ])("%s subtitle reads at 4.5:1 on the selected tile", (_, color) => {
    for (const scheme of SCHEMES) expect(contrast(token(color, scheme), token("lilac-soft", scheme)), scheme).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(color, "dark"), darkCardBackground("support-card-tile-selected"))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps unselected subtitles muted and readable", () => {
    expect(bundles).toContain("text-muted");
    for (const scheme of SCHEMES) expect(contrast(token("muted", scheme), token("surface", scheme)), scheme).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("muted", "dark"), darkCardBackground("support-card-tile:not(.support-card-tile-selected)"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("inline prose links", () => {
  // .legal-prose renders on the page (paper) and in the consent dialog (surface); .profile-markdown on the page.
  it.each([
    [".legal-prose", "paper"],
    [".legal-prose", "surface"],
    [".profile-markdown", "paper"],
  ])("%s links read at 4.5:1 on %s", (selector, bg) => {
    for (const scheme of SCHEMES) expect(contrast(token(linkColor(selector), scheme), token(bg, scheme)), scheme).toBeGreaterThanOrEqual(4.5);
  });
});
