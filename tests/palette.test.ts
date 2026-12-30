import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { opsAlertEmail } from "../src/lib/ops";
import { reviewEmail } from "../src/lib/article-notices";
import { creatorEmail } from "../src/lib/creator-emails";
import { usdcPausedEmail } from "../src/lib/usdc-pause-email";
import { repoAddedEmail, repoOwnerEmail } from "../src/lib/repo-notices";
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

  const ada = { name: "Ada", username: "ada" };
  const support = { id: "1", supporterName: "Grace", message: "Thanks!", amountCents: 1500, units: 15, method: "paypal", test: false, paidAt: 0 };
  const problem = { key: "1", tag: "[paypal] ipn failed", detail: "TypeError", count: 2, firstAt: 0, lastAt: 0, notifiedAt: null, newCount: 2, prevAt: null, prevCount: 0 };
  const repo = { ...ada, fullName: "grace/compiler" };
  /** Every email the site sends, with enough in it to draw each of its parts. */
  const emails = {
    welcome: creatorEmail(ada, "welcome"),
    payment: creatorEmail(ada, "payment"),
    badge: creatorEmail(ada, "badge"),
    "USDC pause": usdcPausedEmail({ ...ada, otherMethods: [] }),
    "repo added": repoAddedEmail({ ...repo, owner: "grace", organization: false }),
    "repo owner": repoOwnerEmail({ ...repo, creator: "Linus", creatorUsername: "linus" }),
    "one support": supportEmail([support]),
    "more support": supportEmail([support, { ...support, id: "2" }]),
    "article to review": reviewEmail([{ title: "One", author: "ada", submittedAt: 0 }, { title: "Two", author: "ada", submittedAt: 0 }]),
    "site alert": opsAlertEmail([problem, { ...problem, key: "2" }]),
  };

  it.each(Object.entries(emails))("are the only ones in the %s email", (_, { html }) => {
    const allowed = new Set<string>([...Object.values(PALETTE.light), ...Object.values(PALETTE.dark), ...Object.values(COIN_COLORS)]);
    const used = [...html.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
    expect(used.filter((colour) => !allowed.has(colour))).toEqual([]);
  });

  it.each(Object.entries(emails))("reach the %s email as values, never as the code that names them", (_, { html, text }) => {
    expect(html).not.toContain("${");
    expect(text).not.toContain("${");
  });

  it("split the rows of a site alert with a line", () => {
    expect(emails["site alert"].html.split(`border-top:1px solid ${PALETTE.light.line}`)).toHaveLength(2);
  });

  it("are not written by hand in link previews, README badges and the supporter wall", () => {
    for (const path of ["src/app/opengraph-image.tsx", "src/app/[username]/opengraph-image.tsx", "src/app/blog/[slug]/opengraph-image.tsx", "src/components/coin-mark.tsx", "src/lib/badge.ts", "src/lib/wall.ts"]) {
      expect(source(path), path).not.toMatch(/#[0-9a-f]{6}\b/i);
    }
  });

  it.each(["light", "dark"] as const)("keep small %s text readable", (scheme) => {
    const c = PALETTE[scheme];
    for (const background of [c.paper, c.surface, c.tile]) expect(contrast(c.muted, background)).toBeGreaterThanOrEqual(4.5);
  });
});
