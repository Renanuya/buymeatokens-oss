import { describe, expect, it } from "vitest";
import { compactNumber, formatTokens, formatUsd, initials, oneLine, shortName, withPeriod } from "../src/lib/format";

describe("initials", () => {
  it("takes the first letters of the first two words", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("ünal")).toBe("ÜN");
    expect(initials("")).toBe("?");
  });

  // Half an emoji is an invalid character: the server and the browser print it differently and React
  // fails to hydrate the creator page.
  it("never cuts an emoji in half", () => {
    expect(initials("Zoë 🚀")).toBe("Z🚀");
    expect(initials("🚀")).toBe("🚀");
    expect(initials("🚀🎉 x").isWellFormed()).toBe(true);
  });
});

describe("withPeriod", () => {
  it("ends a name in one period, and leaves one that already ends a sentence", () => {
    expect(withPeriod("Ada")).toBe("Ada.");
    expect(withPeriod("St. Ada")).toBe("St. Ada.");
    for (const name of ["Ali U.", "Dr.", "Yahoo!", "Who?", "To be…", "Wait..."]) expect(withPeriod(name)).toBe(name);
  });
});

describe("formatUsd", () => {
  it("drops the cents for whole dollar amounts", () => {
    expect(formatUsd(0)).toBe("$0");
    expect(formatUsd(500)).toBe("$5");
    expect(formatUsd(100000)).toBe("$1,000");
  });

  it("shows two decimals for fractional amounts", () => {
    expect(formatUsd(150)).toBe("$1.50");
    expect(formatUsd(1999)).toBe("$19.99");
    expect(formatUsd(5)).toBe("$0.05");
    expect(formatUsd(123456)).toBe("$1,234.56");
  });
});

describe("formatTokens", () => {
  it("counts in millions below one billion", () => {
    expect(formatTokens(1)).toBe("1M");
    expect(formatTokens(999)).toBe("999M");
  });

  it("switches to billions at 1000 units", () => {
    expect(formatTokens(1000)).toBe("1B");
    expect(formatTokens(1500)).toBe("1.5B");
    expect(formatTokens(2000)).toBe("2B");
    expect(formatTokens(12500)).toBe("12.5B");
  });

  it("never ends in .0", () => {
    expect(formatTokens(60_001)).toBe("60B");
    expect(formatTokens(99_960)).toBe("100B");
    expect(formatTokens(100_000)).toBe("100B");
  });

  it("switches to trillions where billions would need four digits", () => {
    expect(formatTokens(999_949)).toBe("999.9B");
    expect(formatTokens(999_950)).toBe("1T");
    expect(formatTokens(1_004_948)).toBe("1T");
    expect(formatTokens(1_500_000)).toBe("1.5T");
    expect(formatTokens(5_024_000)).toBe("5T");
  });
});

describe("compactNumber", () => {
  it("leaves numbers below 1000 as they are", () => {
    expect(compactNumber(0)).toBe("0");
    expect(compactNumber(950)).toBe("950");
    expect(compactNumber(999)).toBe("999");
  });

  it("shortens thousands with one decimal below 10k and none above", () => {
    expect(compactNumber(1000)).toBe("1k");
    expect(compactNumber(1234)).toBe("1.2k");
    expect(compactNumber(15000)).toBe("15k");
    expect(compactNumber(250000)).toBe("250k");
  });

  it("shortens millions with at most one decimal", () => {
    expect(compactNumber(1_000_000)).toBe("1m");
    expect(compactNumber(1_200_000)).toBe("1.2m");
    expect(compactNumber(15_000_000)).toBe("15m");
  });

  it("promotes values that round to a thousand thousands into millions", () => {
    expect(compactNumber(999_499)).toBe("999k");
    expect(compactNumber(999_500)).toBe("1m");
    expect(compactNumber(999_999)).toBe("1m");
  });
});

describe("shortName", () => {
  it("skips a title only when a name follows", () => {
    for (const title of ["Dr.", "Prof", "MR.", "Mrs", "ms."]) {
      expect(shortName(`${title} Ada Lovelace`)).toBe("Ada");
    }
    expect(shortName("Dr")).toBe("Dr");
    expect(shortName("Drake Smith")).toBe("Drake");
  });

  it("drops a trailing comma from the chosen word", () => {
    expect(shortName("Ada, PhD")).toBe("Ada");
    expect(shortName("Dr. Ada, PhD")).toBe("Ada");
  });

  it("takes the first word, but keeps a name that starts with an article whole", () => {
    expect(shortName(" Ada  Lovelace ")).toBe("Ada");
    expect(shortName("The Octocat")).toBe("The Octocat");
    expect(shortName("a Maker")).toBe("a Maker");
    expect(shortName("Theo Smith")).toBe("Theo");
    expect(shortName("  ")).toBe("");
  });
});

describe("oneLine", () => {
  it("collapses whitespace and trims", () => {
    expect(oneLine("  hello   world \n")).toBe("hello world");
    expect(oneLine("first\r\nsecond")).toBe("first second");
  });

  it("turns control characters and line separators into spaces", () => {
    expect(oneLine("a\tb\u0000c\u007fd e f")).toBe("a b c d e f");
  });

  it("drops characters that would break an SVG or a feed, and keeps emoji", () => {
    expect(oneLine("a\uffffb\ufffec\ud800d")).toBe("a b c d");
    expect(oneLine("Ada 🚀")).toBe("Ada 🚀");
  });

  it("keeps text at the limit and truncates longer text with an ellipsis", () => {
    expect(oneLine("x".repeat(40))).toBe("x".repeat(40));
    const cut = oneLine("x".repeat(50));
    expect(cut).toBe(`${"x".repeat(39)}…`);
    expect(Array.from(cut)).toHaveLength(40);
  });

  it("does not leave a space before the ellipsis", () => {
    expect(oneLine("abcd efgh", 6)).toBe("abcd…");
  });

  // Truncation counts code points, so an emoji is never cut in half.
  it("truncates emoji by code point", () => {
    const cut = oneLine("🚀".repeat(50), 10);
    expect(cut).toBe(`${"🚀".repeat(9)}…`);
    expect(cut.isWellFormed()).toBe(true);
  });
});
