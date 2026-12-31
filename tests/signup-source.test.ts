import { describe, expect, it } from "vitest";
import { readSignupSource, signupSourceFrom } from "../src/lib/signup-source";

const from = (landingUrl: string, referrer: string) =>
  signupSourceFrom({ landingUrl, referrer, ownHost: "buymeatokens.com" });

describe("signup source", () => {
  it("prefers the landing page's ref tag over the referrer", () => {
    expect(from("https://buymeatokens.com/?ref=reel-json", "https://l.instagram.com/")).toBe("tag:reel-json");
  });

  it("falls back to the referring site, or a direct visit", () => {
    expect(from("https://buymeatokens.com/", "https://www.google.com/search?q=x")).toBe("search");
    expect(from("https://buymeatokens.com/", "")).toBe("direct");
  });

  it("accepts only sources it knows", () => {
    expect(readSignupSource("site:dev.to")).toBe("site:dev.to");
    for (const bad of [null, "", "nonsense", "<script>", `tag:${"a".repeat(200)}`]) expect(readSignupSource(bad)).toBeNull();
  });
});
