import { readFileSync } from "node:fs";

// The colors people see in each theme, read from theme.css, for tests that measure contrast.

export const SCHEMES = ["light", "dark"] as const;
export type Scheme = (typeof SCHEMES)[number];

const css = readFileSync(new URL("../../src/app/theme.css", import.meta.url), "utf8");
const HEX = "#[0-9a-f]{6}|#[0-9a-f]{3}";
const sixDigits = (hex: string) => (hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex);

/** A `--color-*` token in one theme: `light-dark(#fff, #080808)`, or one value for both. */
export function token(name: string, scheme: Scheme): string {
  const found = css.match(new RegExp(`--color-${name}:\\s*(?:light-dark\\((${HEX}),\\s*(${HEX})\\)|(${HEX}));`, "i"));
  if (!found) throw new Error(`No plain color for --color-${name}`);
  return sixDigits(found[3] ?? found[scheme === "light" ? 1 : 2]);
}

/** The background a payment card part gets in the dark theme, such as `.support-card-field`. */
export function darkCardBackground(className: string): string {
  const start = css.indexOf(`\n.${className} {`);
  const rule = start < 0 ? "" : css.slice(start, css.indexOf("\n}", start));
  const found = rule.match(new RegExp(`@variant dark-theme \\{[^}]*background-color: (${HEX});`, "i"));
  if (!found) throw new Error(`No dark background for .${className}`);
  return sixDigits(found[1]);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast of two #rrggbb colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
