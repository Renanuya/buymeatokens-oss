import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The panel around the homepage demo widens its side padding on small screens. It must never add more than the screen
// grows, or the form narrows as the screen widens. The card inside has the standard inset, the same up to sm.

/** The px value of a `clamp(min, calc(min + (100vw - from) / n), max)` inset, at a screen width. */
function inset(file: string, utility: string) {
  const found = readFileSync(file, "utf8").match(
    new RegExp(String.raw` ${utility}-\[clamp\(([\d.]+)rem,calc\(([\d.]+)rem\+\(100vw-(\d+)px\)/(\d+)\),([\d.]+)rem\)\]`),
  );
  if (!found) throw new Error(`No ${utility} clamp in ${file}`);
  const [min, base, from, divisor, max] = found.slice(1).map(Number);
  return (width: number) => Math.min(max * 16, Math.max(min * 16, base * 16 + (width - from) / divisor));
}

describe("homepage demo insets", () => {
  it("never narrows the form as the screen widens from 320px to the sm breakpoint", () => {
    const panel = inset("src/app/home-page.tsx", "px");
    const usable = (width: number) => width - 2 * panel(width);

    for (let width = 321; width < 640; width++) {
      expect(usable(width), `${width}px`).toBeGreaterThanOrEqual(usable(width - 1) - 1e-9);
    }
    // Unchanged below 360px and from 384px up.
    expect([panel(359), panel(390)]).toEqual([16, 24]);
    const card = readFileSync("src/components/demo-support-card.tsx", "utf8");
    expect(card).toMatch(/<Card\s+inset="standard"/);
    expect(card).not.toMatch(/\bp[xytrbl]?-\[/);
    // One step below sm. The next one starts at sm, together with the panel's own.
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/\.card-inset \{\s*@apply p-5 sm:p-6;/);
  });
});
