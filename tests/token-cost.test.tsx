import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TokenCalculator } from "@/components/token-calculator";
import { NOT_FOUND_METADATA } from "@/lib/seo";
import { formatCost, parseMillions, tokenCost, wordsFor } from "@/lib/token-cost";

describe("token calculator", () => {
  it("reads amounts of millions and refuses anything else", () => {
    expect(parseMillions("1")).toBe(1);
    expect(parseMillions(" 0.5 ")).toBe(0.5);
    expect(parseMillions("1,500")).toBe(1500);
    for (const bad of ["", "0", "-1", "1e9", "abc", "1.2.3", "1,5", "99999999"]) expect(parseMillions(bad), bad).toBeNull();
  });

  it("prices tokens by model and kind", () => {
    expect(tokenCost(1, "opus", "input")).toBe(4);
    expect(tokenCost(10, "opus", "output")).toBe(200);
    expect(formatCost(tokenCost(3, "sonnet", "cached"))).toBe("$0.30");
    expect(formatCost(tokenCost(0.01, "haiku", "input"))).toBe("under $0.01");
    expect(formatCost(tokenCost(100, "fable", "output"))).toBe("$4,000.00");
    expect(wordsFor(1)).toBe("750,000");
  });

  it("shows an answer before anyone types", () => {
    const html = renderToStaticMarkup(<TokenCalculator />);
    expect(html).toContain("$4.00");
    expect(html).toContain("About 750,000 English words");
  });
});

it("tells search engines nothing contradictory about a missing page", () => {
  expect(NOT_FOUND_METADATA.robots).toMatchObject({ index: false });
  expect(NOT_FOUND_METADATA.alternates?.canonical).toBeNull();
});
