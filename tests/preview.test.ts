import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appUrl, devLoginEnabled } from "../src/lib/config";
import { paypalCheckoutUrl } from "../src/lib/paypal";

// The test site of a pull request (docs/maintainers/previews.md): what it opens up must stay shut on the live site.

afterEach(() => vi.unstubAllEnvs());

function deployment(env: "production" | "preview") {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DEV_LOGIN", "true");
  vi.stubEnv("VERCEL_ENV", env);
  vi.stubEnv("VERCEL_URL", "buymeatokens-abc.vercel.app");
  vi.stubEnv("APP_URL", undefined);
}

const checkoutHost = () =>
  new URL(
    paypalCheckoutUrl({ email: "a@example.com", amountCents: 100, itemName: "x", donationId: "d", notifyUrl: "", returnUrl: "", cancelUrl: "" }),
  ).host;

describe("a test site", () => {
  it("has the login without GitHub, its own address and PayPal's sandbox", () => {
    deployment("preview");
    expect(devLoginEnabled()).toBe(true);
    expect(appUrl()).toBe("https://buymeatokens-abc.vercel.app");
    expect(checkoutHost()).toBe("www.sandbox.paypal.com");
  });

  it("changes nothing on the live site, even with DEV_LOGIN set there", () => {
    deployment("production");
    vi.stubEnv("APP_URL", "https://buymeatokens.com");
    expect(devLoginEnabled()).toBe(false);
    expect(appUrl()).toBe("https://buymeatokens.com");
    expect(checkoutHost()).toBe("www.paypal.com");
  });
});

describe("the preview workflows", () => {
  const read = (file: string) => readFileSync(new URL(`../.github/workflows/${file}`, import.meta.url), "utf8");

  it("never deploy to production, and keep the deploy token away from pull request runs", () => {
    expect(read("preview-deploy.yml")).not.toMatch(/--prod\b|--target/);
    expect(read("preview-deploy.yml")).toMatch(/^ {2}workflow_run:/m);
    expect(read("preview.yml")).not.toMatch(/VERCEL_TOKEN|^ *pull_request_target:/m);
  });

  it("never hand the database password to a step on its own, which would print it in a public log", () => {
    expect(read("preview.yml") + read("preview-deploy.yml")).not.toMatch(/outputs\.password/);
  });

  it("derive the same keys, so what the seed encrypts can be read by the site", () => {
    const keys = (text: string) => text.split("\n").filter((line) => line.includes("openssl dgst")).map((line) => line.trim());
    const seeded = keys(read("preview.yml"));
    expect(seeded).toHaveLength(1);
    expect(keys(read("preview-deploy.yml"))).toContain(seeded[0]);
  });
});
