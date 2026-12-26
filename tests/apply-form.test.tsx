import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// No DOM here: the form gets its answer from `form.state`, and effects are collected instead of run.
const form = vi.hoisted(() => ({ state: {} as object, effects: [] as (() => void)[] }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [form.state, () => {}],
  useEffect: (run: () => void) => void form.effects.push(run),
}));
const github = vi.hoisted(() => ({ exists: true as boolean | null, calls: 0 }));
const mocks = vi.hoisted(() => ({ user: null as object | null, saveGuestApplication: vi.fn(), saveApplication: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { url });
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => {} }) }));
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => mocks.user }));
vi.mock("../src/lib/referral", () => ({ currentReferrer: async () => null }));
vi.mock("../src/lib/guest-application", () => ({
  guestApplicationId: async () => null,
  guestApplicationCookie: () => ({ name: "guest", value: "1", options: {} }),
}));
vi.mock("../src/lib/applications", () => ({
  PAYOUT_OPTIONS: [],
  claimGuestApplication: async () => null,
  saveGuestApplication: mocks.saveGuestApplication,
  saveApplication: mocks.saveApplication,
}));
vi.mock("../src/lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/github")>()),
  repoStars: async () => {
    github.calls++;
    return null;
  },
  githubAccount: async () => {
    github.calls++;
    return { exists: github.exists, followers: null };
  },
}));

import { submitApplicationAction } from "../src/app/apply/actions";
import { ApplyForm } from "../src/app/apply/apply-form";

const GOOD = {
  githubLogin: "octocat",
  email: "me@example.com",
  projectName: "Fuel",
  projectUrl: "https://example.com/fuel",
  description: "A tool that thousands of people use every day.",
};
async function submit(change: Partial<typeof GOOD>) {
  const data = new FormData();
  for (const [name, value] of Object.entries({ ...GOOD, ...change })) data.set(name, value);
  return submitApplicationAction({}, data);
}

beforeEach(() => {
  vi.stubEnv("GATED_SIGNUPS", "true");
  github.exists = true;
  github.calls = 0;
  mocks.user = null;
  mocks.saveGuestApplication.mockReset().mockResolvedValue(null);
  mocks.saveApplication.mockReset();
  form.effects = [];
});
afterEach(() => vi.unstubAllEnvs());

describe("sending an application", () => {
  const account = { id: "u1", login: "octocat", authId: "github:1", username: null, accessStatus: null, setupProgress: 0, setupDoneAt: null };
  const repository = { projectUrl: "https://github.com/octocat/fuel" };

  it.each([
    ["a guest", null, "/apply"],
    ["someone signed in", account, "/onboarding"],
  ])("does nothing for %s while signups are open, and leads where /apply does", async (_who, user, url) => {
    mocks.user = user;
    for (const gate of [undefined, "", "false"]) {
      vi.stubEnv("GATED_SIGNUPS", gate);
      await expect(submit(repository)).rejects.toMatchObject({ url });
      await expect(submit({ ...repository, email: "nope" })).rejects.toMatchObject({ url });
    }
    expect(github.calls).toBe(0);
    expect(mocks.saveGuestApplication).not.toHaveBeenCalled();
    expect(mocks.saveApplication).not.toHaveBeenCalled();
  });

  it("asks a guest to try again when GitHub can't check the username, and saves nothing", async () => {
    github.exists = null;
    expect(await submit({})).toMatchObject({
      field: "githubLogin",
      error: expect.stringContaining("try again"),
      values: { githubLogin: "octocat", email: GOOD.email },
    });
    expect(mocks.saveGuestApplication).not.toHaveBeenCalled();
  });

  it("takes an application from a guest GitHub knows, and from an account even when GitHub can't be asked", async () => {
    mocks.saveGuestApplication.mockResolvedValue("a1");
    await expect(submit(repository)).rejects.toMatchObject({ url: "/apply?sent=1" });
    expect(mocks.saveGuestApplication).toHaveBeenCalledOnce();

    mocks.user = account;
    github.exists = null;
    await expect(submit(repository)).rejects.toMatchObject({ url: "/apply?sent=1" });
    expect(mocks.saveApplication).toHaveBeenCalledOnce();
  });
});

describe("the application's errors", () => {
  it.each([
    [{ githubLogin: "" }, "githubLogin"],
    [{ email: "nope" }, "email"],
    [{ projectName: "" }, "projectName"],
    [{ projectUrl: "" }, "projectUrl"],
    [{ description: "Short" }, "description"],
    // Already applied: saveGuestApplication gives nothing back.
    [{}, "githubLogin"],
  ])("%j is an error of the field %s", async (change, field) => {
    expect(await submit(change)).toMatchObject({ field, error: expect.any(String) });
  });

  it("names the username when GitHub doesn't know it", async () => {
    github.exists = false;
    expect(await submit({})).toMatchObject({ field: "githubLogin", error: expect.stringContaining("couldn't find @octocat") });
  });

  it.each(["githubLogin", "projectUrl", "projectName", "description", "email"])("shows under %s, marks it and moves there", (field) => {
    form.state = { field, error: "Please check this." };
    const html = renderToStaticMarkup(
      <ApplyForm askGithub repos={[]} payoutOptions={[]} defaults={{ email: "", projectName: "", projectUrl: "", description: "", tokenUse: "", payout: [], country: "" }} />,
    );
    expect(html.match(/Please check this\./g)).toHaveLength(1);
    expect(html.match(/aria-invalid/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<(input|textarea)[^>]*id="${field}"[^>]*aria-describedby="${field}-error"[^>]*aria-invalid="true"`));
    expect(html).toContain(`id="${field}-error"`);

    const focus = vi.fn();
    vi.stubGlobal("document", { getElementById: (id: string) => (id === field ? { focus } : null) });
    form.effects.forEach((run) => run());
    vi.unstubAllGlobals();
    expect(focus).toHaveBeenCalledOnce();
  });
});
