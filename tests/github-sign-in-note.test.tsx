import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));
vi.mock("../src/lib/referral", () => ({ currentReferrer: async () => null }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));

const NOTE = "We read your public GitHub profile and your verified primary email.";

describe("GitHub sign-in disclosure", () => {
  beforeEach(() => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  });

  async function render(page: "apply" | "login") {
    const { default: Page } = await import(page === "apply" ? "../src/app/apply/page" : "../src/app/login/page");
    return renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
  }

  it("says the same thing on /apply and /login", async () => {
    const apply = await render("apply");
    const login = await render("login");
    for (const html of [apply, login]) expect(html).toContain(NOTE);
    expect(apply).not.toContain("only read your public profile");
  });

  const BUTTON = 'href="/api/auth/github"';
  const readsFirst = (html: string) => {
    expect(html.indexOf(NOTE)).toBeGreaterThan(-1);
    expect(html.indexOf(NOTE)).toBeLessThan(html.indexOf(BUTTON));
  };

  it("comes before the GitHub button in the card on /apply", async () => {
    readsFirst(await render("apply"));
  });

  it("has nothing but the introduction above it on /apply, so a phone's first screen shows the button", async () => {
    const html = await render("apply");
    const button = html.indexOf(BUTTON);
    for (const later of ["Next, pick your page name", "Read the commitment"]) expect(html.indexOf(later)).toBeGreaterThan(button);
  });

  it("comes before the GitHub button on /login", async () => {
    readsFirst(await render("login"));
  });

  it("sizes the button the same on /apply and /login, with the narrow-screen inset", async () => {
    const button = (html: string) => html.match(/<a href="\/api\/auth\/github" class="([^"]*)"/)?.[1];
    const login = button(await render("login"));
    expect(login).toContain("max-[360px]:px-3");
    expect(button(await render("apply"))).toBe(login);
  });
});
