import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));
vi.mock("../src/lib/referral", () => ({ currentReferrer: async () => null }));
vi.mock("../src/lib/guest-application", () => ({ guestApplicationId: async () => null }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));

const NOTE = "We read your public GitHub profile and your verified primary email.";

describe("GitHub sign-in disclosure", () => {
  beforeEach(() => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
    vi.stubEnv("GATED_SIGNUPS", "false");
  });

  it("says the same thing on /apply and /login", async () => {
    const { default: Apply } = await import("../src/app/apply/page");
    const { default: Login } = await import("../src/app/login/page");
    const apply = renderToStaticMarkup(await Apply({ searchParams: Promise.resolve({}) }));
    const login = renderToStaticMarkup(await Login({ searchParams: Promise.resolve({}) }));
    for (const html of [apply, login]) expect(html).toContain(NOTE);
    expect(apply).not.toContain("only read your public profile");
  });
});
