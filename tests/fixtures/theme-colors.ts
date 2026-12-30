import { readFileSync } from "node:fs";

// The colors people see in each theme, read from theme.css, for tests that measure contrast.

export const SCHEMES = ["light", "dark"] as const;
export type Scheme = (typeof SCHEMES)[number];

const css = readFileSync(new URL("../../src/app/theme.css", import.meta.url), "utf8");
const sixDigits = (hex: string) => (hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex);
const block = (selector: string) => {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`No rule for ${selector}`);
  return css.slice(start, css.indexOf("\n}", start));
};

/**
 * A `--color-*` token in one theme, followed through `var()` and `light-dark()`. `inside` reads it as a piece with
 * values of its own does: a night card (".on-night") or a README preview (".preview-light").
 */
export function token(name: string, scheme: Scheme, inside?: ".on-night" | ".preview-light"): string {
  const find = (rules: string) => rules.match(new RegExp(`--color-${name}:\\s*([^;]+);`))?.[1];
  const value = (inside && find(block(inside))) ?? find(css);
  const [, light, dark] = value?.match(/^light-dark\((.+?), ([^,]+)\)$/) ?? [];
  const picked = (light ? (scheme === "light" ? light : dark) : value) ?? "";
  const alias = picked.match(/^var\(--color-([a-z-]+)\)$/)?.[1];
  if (alias) return token(alias, scheme, inside);
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(picked)) throw new Error(`No plain color for --color-${name}`);
  return sixDigits(picked);
}

/** The background a payment card part gets in the dark theme, such as `.support-card-tile:hover`. */
export function darkCardBackground(selector: string): string {
  const name = block(`.${selector}`).match(/@variant dark-theme \{[^}]*background-color: var\(--color-([a-z-]+)\);/)?.[1];
  if (!name) throw new Error(`No dark background for .${selector}`);
  return token(name, "dark");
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
