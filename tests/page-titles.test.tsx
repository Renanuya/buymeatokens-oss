import { beforeEach, describe, expect, it, vi } from "vitest";

const users = vi.hoisted(() => ({ getUserByUsername: vi.fn() }));
vi.mock("../src/lib/users", async (importOriginal) => ({ ...(await importOriginal<typeof import("../src/lib/users")>()), ...users }));
const pageCreator = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/page-creator", () => ({ pageCreator }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

beforeEach(() => {
  vi.mocked(headers).mockResolvedValue(new Headers({ "accept-language": "en-US,en;q=0.9" }));
  vi.mocked(cookies).mockResolvedValue({ get: () => undefined } as never);
});


import { generateMetadata as thanksMetadata } from "../src/app/[username]/thanks/page";
import { metadata as apply } from "../src/app/apply/page";
import { metadata as analytics } from "../src/app/dashboard/analytics/page";
import { metadata as dashboard } from "../src/app/dashboard/layout";
import { metadata as page } from "../src/app/dashboard/settings/page";
import { metadata as payments } from "../src/app/dashboard/stripe/page";
import { metadata as notFound } from "../src/app/not-found";
import { generateMetadata as roadmapMetadata } from "../src/app/roadmap/[[...filter]]/page";
import { cookies, headers } from "next/headers";
import { generateMetadata as creatorMetadata } from "../src/app/[username]/page";

describe("browser tab titles", () => {
  it("tells the dashboard tabs apart, each with the site's name", () => {
    expect(dashboard.title).toEqual({ default: "Dashboard", template: "%s · buymeatokens" });
    expect([analytics.title, page.title, payments.title]).toEqual(["Analytics", "Page", "Payments"]);
  });

  it("calls /apply what it does", () => {
    expect(apply.title).toBe("Create your page");
  });

  it("says Not found on every kind of 404", async () => {
    expect(notFound.title).toBe("Not found");
    expect((await roadmapMetadata({ params: Promise.resolve({ filter: ["nope"] }) })).title).toBe("Not found");
    const params = Promise.resolve({ username: "ada" });
    users.getUserByUsername.mockResolvedValue(null);
    expect((await thanksMetadata({ params })).title).toBe("Not found");
    users.getUserByUsername.mockResolvedValue({ username: "ada" });
    expect((await thanksMetadata({ params })).title).toBe("Thank you");
  });
});

describe("creator page description", () => {
  const markdownBio =
    "**Fast** [viewer](https://example.com) is a tool for pg_stat_viewer " +
    "and many other things. " +
    "Another sentence to push the bio past the length limit. ".repeat(10);

  const ada = {
    username: "ada",
    displayName: "Ada",
    bio: markdownBio,
    projectName: null,
  };

  it("cleans markdown and keeps underscore names whole", async () => {
    pageCreator.mockResolvedValue(ada);
    const meta = await creatorMetadata({ params: Promise.resolve({ username: "ada" }), searchParams: Promise.resolve({}) });
    const desc = meta.description as string;

    expect(desc).not.toMatch(/[*[\]()]/);
    expect(desc).toContain("pg_stat_viewer");
    expect(desc.length).toBeLessThanOrEqual(200);
    // the same cleaned text is reused in every metadata slot
    expect(meta.openGraph?.description).toBe(desc);
    expect(meta.twitter?.description).toBe(desc);
  });

  it("cuts at a sentence or whole word", async () => {
    pageCreator.mockResolvedValue(ada);
    const meta = await creatorMetadata({ params: Promise.resolve({ username: "ada" }), searchParams: Promise.resolve({}) });
    const desc = meta.description as string;
    expect(desc).toMatch(/limit\.$/);
  });

  it("falls back to the support sentence for a picture-only bio", async () => {
    pageCreator.mockResolvedValue({ ...ada, bio: "![alt](https://example.com/pic.png)" });
    const meta = await creatorMetadata({ params: Promise.resolve({ username: "ada" }), searchParams: Promise.resolve({}) });

    expect(meta.description).toContain("AI tokens");
    expect(meta.description).not.toMatch(/[*[\]()]/);
  });

  it("ends a wordy bio at a whole word, not mid-word", async () => {
    pageCreator.mockResolvedValue({ ...ada, bio: "wonderful databases everywhere ".repeat(20) });
    const meta = await creatorMetadata({ params: Promise.resolve({ username: "ada" }), searchParams: Promise.resolve({}) });
    const desc = meta.description as string;

    expect(desc.length).toBeLessThanOrEqual(200);
    // Cut on a word boundary: a whole word from the repeating phrase, then an ellipsis.
    expect(desc).toMatch(/(^| )(wonderful|databases|everywhere)…$/);
  });
});
