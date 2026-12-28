import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMAIL_COLORS, renderEmail } from "../src/lib/email-layout";

const THEME = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");

describe("the shared email layout", () => {
  it("uses the site's own colors in both themes", () => {
    for (const [name, [light, dark]] of Object.entries(EMAIL_COLORS)) {
      // The first definition is the site's; later ones are for light previews.
      expect(new RegExp(`--color-${name}: light-dark\\((.+), (.+)\\);`).exec(THEME)?.slice(1), name).toEqual([light, dark]);
    }
  });

  it("escapes every text it is given", () => {
    const bad = '<i>"x"</i>';
    const html = renderEmail({
      title: bad, preheader: bad, eyebrow: bad, heading: bad, greeting: bad, paragraphs: [bad], footer: bad,
      total: { amount: bad, line: bad }, button: { label: bad, url: bad }, footerLink: { label: bad, url: bad },
    });
    expect(html).not.toContain("<i>");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });
});
