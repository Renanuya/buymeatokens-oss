import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { opsAlertEmail } from "../src/lib/ops";
import { creatorEmail } from "../src/lib/creator-emails";
import { COIN_COLORS } from "../src/lib/coin";
import { PALETTE } from "../src/lib/palette";
import { supportEmail } from "../src/lib/support-emails";
import { contrast, token } from "./fixtures/theme-colors";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sixDigits = (hex: string) => (hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex);

/** A token inside `.preview-light`, or the light theme's own where the block leaves it alone. */
function previewLight(name: string) {
  const css = source("src/app/theme.css");
  const start = css.indexOf("\n.preview-light {");
  const found = css.slice(start, css.indexOf("\n}", start)).match(new RegExp(`--color-${name}: (#[0-9a-f]+);`));
  return found ? sixDigits(found[1]) : token(name, "light");
}

describe("colours outside the site's pages", () => {
  it("are the theme's own", () => {
    for (const [name, value] of Object.entries(PALETTE.light)) expect(value, `light ${name}`).toBe(previewLight(name));
    for (const [name, value] of Object.entries(PALETTE.dark)) expect(value, `dark ${name}`).toBe(token(name, "dark"));
  });

  it("are the only ones in emails", () => {
    const allowed = new Set<string>([...Object.values(PALETTE.light), ...Object.values(PALETTE.dark), ...Object.values(COIN_COLORS)]);
    const emails = [
      creatorEmail({ name: "Ada", username: "ada" }, "payment"),
      supportEmail([{ id: "1", supporterName: "Grace", message: "Thanks!", amountCents: 1500, units: 15, method: "paypal", test: false, paidAt: 0 }]),
      opsAlertEmail([]),
    ];
    for (const { html } of emails) {
      const used = [...html.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
      expect(used.filter((colour) => !allowed.has(colour))).toEqual([]);
    }
  });

  it("are not written by hand in link previews and the supporter wall", () => {
    for (const path of ["src/app/opengraph-image.tsx", "src/app/[username]/opengraph-image.tsx", "src/app/blog/[slug]/opengraph-image.tsx", "src/lib/wall.ts"]) {
      expect(source(path), path).not.toMatch(/#[0-9a-f]{6}\b/i);
    }
  });

  it.each(["light", "dark"] as const)("keep small %s text readable", (scheme) => {
    const c = PALETTE[scheme];
    for (const background of [c.paper, c.surface, c.tile]) expect(contrast(c.muted, background)).toBeGreaterThanOrEqual(4.5);
  });
});
