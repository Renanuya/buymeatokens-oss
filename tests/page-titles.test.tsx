import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const users = vi.hoisted(() => ({ getUserByUsername: vi.fn() }));
vi.mock("../src/lib/users", async (importOriginal) => ({ ...(await importOriginal<typeof import("../src/lib/users")>()), ...users }));

import { generateMetadata as thanksMetadata } from "../src/app/[username]/thanks/page";
import { generateMetadata as applyMetadata } from "../src/app/apply/page";
import { metadata as analytics } from "../src/app/dashboard/analytics/page";
import { metadata as dashboard } from "../src/app/dashboard/layout";
import { metadata as page } from "../src/app/dashboard/settings/page";
import { metadata as payments } from "../src/app/dashboard/stripe/page";
import { metadata as notFound } from "../src/app/not-found";
import { generateMetadata as roadmapMetadata } from "../src/app/roadmap/[[...filter]]/page";

describe("browser tab titles", () => {
  beforeEach(() => vi.stubEnv("GATED_SIGNUPS", "false"));
  afterEach(() => vi.unstubAllEnvs());

  it("tells the dashboard tabs apart, each with the site's name", () => {
    expect(dashboard.title).toEqual({ default: "Dashboard", template: "%s · buymeatokens" });
    expect([analytics.title, page.title, payments.title]).toEqual(["Analytics", "Page", "Payments"]);
  });

  it("speaks of applying only while sign-ups are gated", () => {
    expect(applyMetadata().title).toBe("Create your page");
    vi.stubEnv("GATED_SIGNUPS", "true");
    expect(applyMetadata().title).toBe("Apply for early access");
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
