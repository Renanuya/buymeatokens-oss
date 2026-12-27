import { describe, expect, it, vi } from "vitest";

const users = vi.hoisted(() => ({ getUserByUsername: vi.fn() }));
vi.mock("../src/lib/users", async (importOriginal) => ({ ...(await importOriginal<typeof import("../src/lib/users")>()), ...users }));

import { generateMetadata as thanksMetadata } from "../src/app/[username]/thanks/page";
import { metadata as apply } from "../src/app/apply/page";
import { metadata as analytics } from "../src/app/dashboard/analytics/page";
import { metadata as dashboard } from "../src/app/dashboard/layout";
import { metadata as page } from "../src/app/dashboard/settings/page";
import { metadata as payments } from "../src/app/dashboard/stripe/page";
import { metadata as notFound } from "../src/app/not-found";
import { generateMetadata as roadmapMetadata } from "../src/app/roadmap/[[...filter]]/page";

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
