import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/readme-badge-actions", () => ({ startReadmeBadgeAction: async () => undefined }));
vi.mock("../src/app/dashboard/badge-actions", () => ({ trackBadgeCopy: vi.fn() }));

import { BadgeBuilder } from "../src/components/badge-builder";
import { README_ACCESS_NOTE } from "../src/components/readme-quick-add";
import { WallBuilder } from "../src/components/wall-builder";
import { WebsiteBuilder } from "../src/components/website-builder";
import { contrast, token } from "./fixtures/theme-colors";
import { BADGE_BACKGROUNDS } from "../src/lib/badge-options";

const props = { username: "maker", base: "https://example.com", pageUrl: "https://example.com/maker" };
const badge = renderToStaticMarkup(<BadgeBuilder {...props} hasGoal={false} />);
const wall = renderToStaticMarkup(<WallBuilder {...props} />);
const website = renderToStaticMarkup(<WebsiteBuilder {...props} />);

describe("the badge, wall and website builders", () => {
  it("says what GitHub access is for only where Add to README is offered", () => {
    const adding = renderToStaticMarkup(<BadgeBuilder {...props} hasGoal={false} repo="maker/tool" back="/dashboard" />);
    expect(adding).toContain(README_ACCESS_NOTE);
    expect(badge).not.toContain(README_ACCESS_NOTE);
  });

  it("offers the FUNDING.yml line that points GitHub's Sponsor button at the page", () => {
    expect(badge).toContain("custom: [&quot;https://example.com/maker&quot;]");
    expect(badge).toContain(".github/FUNDING.yml");
    expect(badge).toContain("your repository");
    const linked = renderToStaticMarkup(<BadgeBuilder {...props} hasGoal={false} repo="maker/tool" />);
    expect(linked).toContain("maker/tool</span>, then turn on Sponsorships");
  });

  // Without a container around it, the shape picker would stay in three columns on wide screens too.
  it.each([["badge", badge], ["wall", wall], ["website", website]])("lets the %s options follow the card, not the window", (_, html) => {
    expect(html).toMatch(/class="@container [^"]*"><div role="radiogroup" aria-label="[^"]*" class="grid w-full grid-cols-3 [^"]*@sm:flex/);
  });

  it.each([["badge", badge], ["website", website]])("draws an edge around the dark colour of the %s in the dark theme", (_, html) => {
    const dot = html.match(/aria-label="Dark"[^>]*><span class="([^"]*)"/)?.[1] ?? "";
    expect(dot).toContain("dark-theme:ring-field-edge");
    expect(contrast(token("field-edge", "dark"), token("surface", "dark"))).toBeGreaterThanOrEqual(3);
    expect(contrast(BADGE_BACKGROUNDS.dark, token("surface", "dark"))).toBeLessThan(3);
  });

  it("keeps the website preview's own page light, so a dark frame shows through it", () => {
    expect(website).toMatch(/<iframe[^>]*class="[^"]*\bscheme-light\b/);
  });
});
