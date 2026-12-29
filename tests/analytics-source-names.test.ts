import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../src/app/dashboard/analytics/page.tsx", import.meta.url), "utf8");

describe("analytics source names", () => {
  it("uses break-words on phones and truncates only from sm up", () => {
    const name = page.match(/className="([^"]*)" title=\{label\}/)?.[1] ?? "";
    expect(name, "source name classes").toContain("break-words");
    expect(name.split(" "), "source name classes").not.toContain("truncate");
    expect(name.split(" "), "source name classes").toContain("sm:truncate");
  });
});
