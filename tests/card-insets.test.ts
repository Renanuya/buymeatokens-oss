import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const css = read("src/app/globals.css");
const rule = (name: string) => css.match(new RegExp(`\\n  \\.${name} \\{\\s*@apply ([^;]+);`))?.[1];

/** The panels that must take their inset from a named variant: [file, class list that must be in it]. */
function uses(cases: [string, string][]) {
  for (const [file, classes] of cases) expect(read(file), file).toContain(classes);
}

describe("shared card insets", () => {
  it("names the card, compact, field and dialog variants", () => {
    expect(rule("card")).toContain("rounded-2xl");
    expect(rule("card-inset")).toBe("p-5 sm:p-6");
    expect(rule("card-compact")).toBe("p-4");
    expect(rule("field")).toContain("rounded-xl");
    expect(rule("dialog-card")).toContain("rounded-[20px]");
  });

  it("gives the profile's payment and supporter cards the same inset", () => {
    uses([
      ["src/app/[username]/support-form.tsx", '"card-inset rounded-[18px] border border-line bg-white shadow-'],
      ["src/components/creator-page.tsx", '"card-inset mt-4 rounded-[18px] border border-line bg-white"'],
    ]);
  });
});
