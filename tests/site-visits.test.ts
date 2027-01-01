import { describe, expect, it } from "vitest";
import { SITE_VISITS_SCRIPT } from "../src/lib/site-visits";

type Visit = { type: string; url: string };

/** Runs the inline script like the browser does and returns the filter it hands to Vercel's script. */
function filter(): (visit: Visit) => Visit | null {
  const page: { vaq?: ArrayLike<unknown>[] } = {};
  // The script runs as text in <head>, so the test runs that same text.
  new Function("window", SITE_VISITS_SCRIPT)(page);
  const [name, beforeSend] = Array.from(page.vaq![0]);
  expect(name).toBe("beforeSend");
  return beforeSend as (visit: Visit) => Visit | null;
}

const send = (path: string) => filter()({ type: "pageview", url: `https://buymeatokens.com${path}` });

describe("site visits", () => {
  it.each(["/", "/tr", "/blog/what-is-a-token-in-ai", "/login", "/onboarding/page", "/directory"])("counts %s", (path) => {
    expect(send(path)).toEqual({ type: "pageview", url: `https://buymeatokens.com${path}` });
  });

  it.each(["/renanuya", "/renanuya/thanks", "/dashboard", "/dashboard/stripe", "/admin", "/alerts/secret-token", "/blogger"])(
    "never sends %s",
    (path) => expect(send(path)).toBeNull(),
  );

  it("cuts the query string and the hash", () => {
    expect(send("/login?next=%2Fdashboard&code=abc#x")?.url).toBe("https://buymeatokens.com/login");
  });

  it("sends nothing when the address can't be read", () => {
    expect(filter()({ type: "pageview", url: "not a url" })).toBeNull();
  });
});
