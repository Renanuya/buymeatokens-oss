import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// No DOM here: the form gets its answer from `form.state`, and effects are collected instead of run.
const form = vi.hoisted(() => ({ state: {} as object, effects: [] as (() => void)[] }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [form.state, () => {}],
  useEffect: (run: () => void) => void form.effects.push(run),
}));
const github = vi.hoisted(() => ({ exists: true as boolean | null }));
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));
vi.mock("../src/lib/referral", () => ({ currentReferrer: async () => null }));
vi.mock("../src/lib/guest-application", () => ({ guestApplicationId: async () => null }));
vi.mock("../src/lib/applications", () => ({ PAYOUT_OPTIONS: [], saveGuestApplication: async () => null }));
vi.mock("../src/lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/github")>()),
  repoStars: async () => null,
  githubAccount: async () => ({ exists: github.exists, followers: null }),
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
  github.exists = true;
  form.effects = [];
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
