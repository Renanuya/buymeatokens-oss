import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", async (original) => ({
  ...await original<typeof import("next/navigation")>(),
  usePathname: () => route.pathname,
}));
vi.mock("../src/app/actions/auth", () => ({ logout: vi.fn() }));

import { DashboardNav } from "../src/app/dashboard/dashboard-nav";
import { AccountMenu } from "../src/app/dashboard/account-menu";
import { MobileMenu } from "../src/components/mobile-menu";
import { NavigationLink } from "../src/components/navigation-link";
import { ReadmeTools } from "../src/components/readme-tools";
import { isCurrentRoute } from "../src/lib/navigation";

beforeEach(() => { route.pathname = "/dashboard"; });

describe("page navigation", () => {
  it.each([
    ["/dashboard", "/dashboard", true, true],
    ["/dashboard/", "/dashboard", true, true],
    ["/dashboard/analytics", "/dashboard", true, false],
    ["/dashboard/settings", "/dashboard/settings", false, true],
    ["/dashboard/settings/profile", "/dashboard/settings", false, true],
    ["/dashboard/settings-old", "/dashboard/settings", false, false],
    ["/dashboard/accounting", "/dashboard/account", false, false],
    ["/blog/post", "/blog", false, true],
    ["/blogger", "/blog", false, false],
    ["/dashboard/analytics?range=7d", "/dashboard/analytics", false, true],
    ["/dashboard#supporter-wall", "/dashboard", true, true],
    ["/faq", "/", false, false],
  ])("matches %s against %s (exact: %s)", (path, href, exact, expected) => {
    expect(isCurrentRoute(path, href, exact)).toBe(expected);
  });

  it.each(["/dashboard", "/dashboard/analytics", "/dashboard/settings", "/dashboard/stripe", "/dashboard/account"])(
    "marks exactly one destination at %s, while keeping all five links available", (path) => {
      route.pathname = path;
      const html = renderToStaticMarkup(<DashboardNav />);
      const links = html.match(/<a\b[^>]*>/g) ?? [];
      expect(links).toHaveLength(5);
      const current = links.filter((link) => link.includes('aria-current="page"'));
      expect(current).toHaveLength(1);
      expect(current[0]).toContain(`href="${path}"`);
      expect(html).not.toMatch(/role="tab/);
    },
  );

  it("keeps the parent section selected on nested pages without selecting Overview", () => {
    route.pathname = "/dashboard/settings/profile";
    const html = renderToStaticMarkup(<DashboardNav />);
    const current = (html.match(/<a\b[^>]*>/g) ?? []).filter((link) => link.includes('aria-current="page"'));
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/dashboard/settings"');
  });

  it("keeps public-page links as normal links with a current-page marker", () => {
    route.pathname = "/blog/a-post";
    const html = renderToStaticMarkup(<NavigationLink href="/blog">Blog</NavigationLink>);
    expect(html).toContain('href="/blog"');
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain('role="button"');
    expect(html).not.toContain("Loading page");
  });

  it("provides the admin destination only when requested by the authenticated layout", () => {
    expect(renderToStaticMarkup(<DashboardNav />)).not.toContain('href="/admin"');
    expect(renderToStaticMarkup(<DashboardNav showAdmin />)).toContain('href="/admin"');
    const account = { name: "Ada Morgan", username: "ada", avatarUrl: null };
    expect(renderToStaticMarkup(<AccountMenu {...account} />)).not.toContain('href="/admin"');
    expect(renderToStaticMarkup(<AccountMenu {...account} showAdmin />)).toContain('href="/admin"');
  });
});

describe("navigation disclosures", () => {
  it("names the avatar trigger, connects its closed panel, and uses ordinary navigation semantics", () => {
    const html = renderToStaticMarkup(<AccountMenu name="Ada Morgan" username="ada" avatarUrl={null} />);
    expect(html).toContain('aria-label="Account options for Ada Morgan"');
    expect(html).toContain('aria-expanded="false"');
    const id = /aria-controls="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}" hidden=""`);
    expect(html).toContain('aria-label="Account options"');
    expect(html).not.toMatch(/role="menu|aria-haspopup="menu/);
    expect(html).toContain('href="/ada"');
    expect(html).toContain("Log out");
  });

  it("exposes the current page inside the native phone disclosure", () => {
    route.pathname = "/directory";
    const html = renderToStaticMarkup(<MobileMenu links={[{ href: "/directory", label: "Directory" }]} />);
    expect(html).toContain("<details");
    expect(html).toContain('aria-label="Menu"');
    expect(html).toContain('aria-current="page"');
  });
});

describe("README tool tabs", () => {
  it("connects every tab to a mounted panel, with only the selected tab in the tab sequence", () => {
    const html = renderToStaticMarkup(<ReadmeTools username="ada" pageUrl="https://example.test/ada" base="https://example.test" hasGoal />);
    const tabs = html.match(/<button\b[^>]*role="tab"[^>]*>/g) ?? [];
    const panels = html.match(/<div\b[^>]*role="tabpanel"[^>]*>/g) ?? [];
    expect(tabs).toHaveLength(3);
    expect(panels).toHaveLength(3);
    expect(tabs.filter((tab) => tab.includes('tabindex="0"'))).toHaveLength(1);
    expect(tabs.filter((tab) => tab.includes('tabindex="-1"'))).toHaveLength(2);
    expect(panels.filter((panel) => panel.includes('hidden=""'))).toHaveLength(2);
    for (const tab of tabs) {
      const tabId = /\bid="([^"]+)"/.exec(tab)?.[1];
      const panelId = /aria-controls="([^"]+)"/.exec(tab)?.[1];
      expect(panels.some((panel) => panel.includes(`id="${panelId}"`) && panel.includes(`aria-labelledby="${tabId}"`))).toBe(true);
    }
    // All builders are mounted; switching panels does not recreate their local selections.
    expect(html).toContain('aria-label="Wall colours"');
    expect(html).toContain("Floating");
    expect(html).toContain("Compact");
  });
});
