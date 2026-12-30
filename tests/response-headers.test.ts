import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("response headers", () => {
  it("keeps other sites from showing our pages in a frame", async () => {
    const rules = await nextConfig.headers!();
    const pages = rules.find((rule) => rule.headers.some((h) => h.key === "X-Frame-Options"))!;
    const sent = Object.fromEntries(pages.headers.map((h) => [h.key, h.value]));
    expect(sent["Content-Security-Policy"]).toBe("frame-ancestors 'self'");
    // On trial, so it can't break a page: see tests/csp.test.ts.
    expect(sent["Content-Security-Policy-Report-Only"]).toContain("script-src 'self'");
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    const match = new RegExp(`^${pages.source}$`);
    for (const path of ["/", "/dashboard/stripe", "/apiary", "/widget.js"]) expect(path, path).toMatch(match);
    // Uploaded photos come with a stricter policy of their own.
    expect("/api/avatar/maker").not.toMatch(match);
  });
});
