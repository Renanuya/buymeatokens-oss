import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoinBody } from "../src/components/flippable-token";
import { HERO_SLOGAN, HomeHero } from "../src/components/home-hero";

import { bundleTile } from "../src/components/support-controls";

const html = renderToStaticMarkup(<HomeHero creators={[]} />);
const heading = html.match(/<h1\b[^>]*>/)?.[0] ?? "";

it("uses the payment form styles for the selected amount and both alternatives", () => {
  expect(html.split(bundleTile("preview", true))).toHaveLength(2);
  expect(html.split(bundleTile("preview", false))).toHaveLength(3);
});

describe("homepage hero heading", () => {
  it("names the heading with the slogan only, not with the coin button inside it", () => {
    expect(heading).toContain(`aria-label="${HERO_SLOGAN}"`);
    expect(heading).not.toContain("Flip");
    expect(HERO_SLOGAN).toBe("You ship the code. They cover the AI tokens.");
  });

  it("keeps the slogan text in the heading for search engines", () => {
    const text = html.slice(html.indexOf("<h1")).split("</h1>")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toContain("You ship the code.");
    expect(text).toContain("AI tokens.");
  });

  it("still renders the coin as its own labelled, focusable button", () => {
    const button = html.match(/<button\b[^>]*aria-label="Flip the BMT token"[^>]*>/)?.[0] ?? "";
    expect(button).toContain('type="button"');
    expect(button).not.toContain("tabindex");
    expect(button).not.toContain("aria-hidden");
    expect(button).not.toMatch(/ disabled/);
  });

  it("lifts the line's mask for the coin's focus ring, which is taller than the line", () => {
    const css = readFileSync("src/components/flippable-token.module.css", "utf8");
    expect(css).toMatch(/\.headline:has\([^{]*\.button:focus-visible\) :global\(\.reveal-line\) \{ overflow: visible; \}/);
  });
});

describe("the coin's BMT side", () => {
  it("is metallic before a toss lands on it too, so its colour doesn't jump on landing", () => {
    const bmtSide = (unlocked: boolean) => renderToStaticMarkup(<CoinBody unlocked={unlocked} />).match(/<span class="[^"]*"><span class="[^"]*">BMT/)?.[0];
    expect(bmtSide(false)).toContain("early-supporter-badge");
    expect(bmtSide(false)).toBe(bmtSide(true));
  });

  it("can't be tossed again until the words beside it have become a hologram", () => {
    const lock = readFileSync("src/components/flippable-token.tsx", "utf8").match(/HOLOGRAM_MS = (\d+)/)?.[1];
    const fade = readFileSync("src/components/flippable-token.module.css", "utf8").match(/\.hologram \{ transition: color ([\d.]+)s/)?.[1];
    expect(Number(lock)).toBe(Number(fade) * 1000);
  });
});
