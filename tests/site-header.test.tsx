import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));

import { SiteHeader } from "../src/components/site-header";

function links(path: string) {
  at.path = path;
  const html = renderToStaticMarkup(<SiteHeader />);
  const bar = html.slice(0, html.indexOf("</nav>"));
  const [signedOut, signedIn] = html.split("<details").slice(1);
  return { bar, signedOut, signedIn };
}
const link = (html: string, href: string) => html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`))?.[0] ?? "";
const current = (html: string) => [...html.matchAll(/<a [^>]*>/g)].map(([tag]) => tag).filter((tag) => tag.includes('aria-current="page"')).map((tag) => tag.match(/href="([^"]*)"/)![1]);

describe("the site menu", () => {
  it("names the main navigation landmark", () => {
    expect(links("/").bar).toMatch(/<nav\b[^>]* aria-label="Main"/);
  });

  it.each([
    ["/leaderboard", ["/leaderboard"]],
    ["/blog/fund-your-ai-tokens", ["/blog"]],
    ["/directory/search", ["/directory"]],
    ["/", []],
    ["/blogs", []],
  ])("on %s marks %j as the current page, in the bar and in the phone menu", (path, expected) => {
    const { bar, signedOut, signedIn } = links(path);
    for (const part of [bar, signedOut, signedIn]) expect(current(part)).toEqual(expected);
  });

  it("leaves out what the bar already shows beside it", () => {
    const { signedOut, signedIn } = links("/");
    // The widths at which the button and "Log in" appear in the bar (site-header.tsx).
    expect(link(signedOut, "/apply")).toContain("min-[25rem]:hidden");
    expect(link(signedOut, "/login")).toContain("md:hidden");
    expect(link(signedIn, "/dashboard")).toContain("min-[25rem]:hidden");
    expect(link(signedOut, "/roadmap")).not.toMatch(/[:\]]hidden/);
  });
});
