import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: null as object | null, referrer: null as object | null }));
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => mocks.user }));
vi.mock("../src/lib/referral", () => ({ currentReferrer: async () => mocks.referrer }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { url });
  },
}));

import ApplyPage from "../src/app/apply/page";

beforeEach(() => {
  mocks.user = null;
  mocks.referrer = null;
  vi.stubEnv("GITHUB_CLIENT_ID", "id");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  // The setting that used to bring the application form back does nothing.
  vi.stubEnv("GATED_SIGNUPS", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("/apply", () => {
  it("offers a visitor the GitHub sign-in and nothing to apply for", async () => {
    const html = renderToStaticMarkup(await ApplyPage());
    expect(html).toContain('href="/api/auth/github"');
    // The only fields are the theme choice in the footer.
    expect(html).not.toMatch(/<form|<textarea|type="(?:text|email|url)"|on the list|invited you/i);
  });

  it("still says whose invite link was followed", async () => {
    mocks.referrer = { displayName: "Ada", username: "ada", avatarUrl: null };
    const html = renderToStaticMarkup(await ApplyPage());
    expect(html).toContain("invited you");
    expect(html).not.toContain("priority");
  });

  it.each([
    ["without a page to the setup", { username: null, setupProgress: 0, setupDoneAt: null }, "/onboarding"],
    ["with a page to the dashboard", { username: "ada", setupProgress: 8, setupDoneAt: 1 }, "/dashboard"],
  ])("sends someone signed in %s", async (_who, user, url) => {
    mocks.user = user;
    await expect(ApplyPage()).rejects.toMatchObject({ url });
  });
});
