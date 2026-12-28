import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), pathname: "/admin" }));
vi.mock("../src/lib/admin-panel", async (original) => ({ ...(await original<typeof import("../src/lib/admin-panel")>()), alertCount: async () => 3 }));
vi.mock("../src/lib/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), usePathname: () => mocks.pathname }));

const { default: AdminLayout } = await import("../src/app/admin/layout");
const { DashboardNav } = await import("../src/app/dashboard/dashboard-nav");

afterEach(() => vi.unstubAllEnvs());

describe("the admin area", () => {
  it("has its own menu and a way back to the dashboard", async () => {
    vi.stubEnv("ADMIN_GITHUB_IDS", "1");
    mocks.getCurrentUser.mockResolvedValue({ login: "owner", authId: "github:1" });
    for (const [pathname, current] of [["/admin", "/admin"], ["/admin/creators/u1", "/admin/creators"], ["/admin/emails", "/admin/emails"], ["/admin/readme", "/admin/readme"]]) {
      mocks.pathname = pathname;
      const html = renderToStaticMarkup(await AdminLayout({ children: "content" }));
      for (const href of ["/admin", "/admin/creators", "/admin/payments", "/admin/alerts", "/admin/emails", "/admin/readme", "/dashboard"]) expect(html).toContain(`href="${href}"`);
      // Once in the menu of wide screens and once in the bar on phones.
      const marked = [...html.matchAll(/<a[^>]*aria-current="page"[^>]*>/g)].map(([tag]) => /href="([^"]+)"/.exec(tag)?.[1]);
      expect(marked).toEqual([current, current]);
    }
  });

  it("is a 404 for everyone else", async () => {
    vi.stubEnv("ADMIN_GITHUB_IDS", "1");
    for (const viewer of [null, { login: "other", authId: "github:2" }, { login: "owner", authId: "dev:owner" }]) {
      mocks.getCurrentUser.mockResolvedValue(viewer);
      await expect(AdminLayout({ children: "content" })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    }
  });

  it("is not a tab of the creator dashboard", () => {
    expect(renderToStaticMarkup(<DashboardNav />)).not.toContain("/admin");
  });
});
