import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AUTOPLAY_UNITS, DemoSupportCard, badgeTotalAfter } from "../src/components/demo-support-card";
import { renderBadge } from "../src/lib/badge";
import { DEMO_BADGE_START, demoBadge } from "../src/lib/demo-badge";
import { formatTokens } from "../src/lib/format";

// The homepage demo plays itself. The tile it selects, the amount it announces and the badge delta are one value.

describe("homepage demo badge", () => {
  it("adds the selected 25M to the 128M badge", () => {
    expect(AUTOPLAY_UNITS).toBe(25);
    expect(formatTokens(badgeTotalAfter(128, AUTOPLAY_UNITS))).toBe("153M");
  });

  it("is the README badge itself, starting at 128M", () => {
    const badge = renderBadge(...demoBadge(DEMO_BADGE_START));
    expect(badge).toContain("128M tokens");
    expect(badge).toBe(renderBadge("128M tokens", "button", "light")); // Light, so it stands out on the dark panel.
    expect(renderToStaticMarkup(<DemoSupportCard badge={badge} />)).toContain(badge);
  });

  it("counts up with the same renderer, loaded only when the demo is used", () => {
    const source = readFileSync("src/components/demo-support-card.tsx", "utf8");
    expect(source).toContain("draw(...demoBadge(shownCount))");
    expect(source).toContain('import("@/lib/badge")');
    expect(source).not.toMatch(/from "@\/lib\/badge"/); // It would put the badge font in the page's own script.
  });

  it("has no sound", () => {
    expect(renderToStaticMarkup(<DemoSupportCard />)).not.toMatch(/sound/i);
  });

  it("pays the autoplay amount, not a hard-coded one", () => {
    // The scripted run lives in an effect, which static rendering never runs, so check the call site.
    const source = readFileSync("src/components/demo-support-card.tsx", "utf8");
    expect(source).toContain("pay(AUTOPLAY_UNITS, timers)");
    expect(source).not.toMatch(/pay\(\d/);
  });
});
