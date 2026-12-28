import { INTER_TIGHT_600, INTER_TIGHT_700, type BadgeFont } from "./badge-font";
import { BADGE_BACKGROUNDS, TEST_MARK, type BadgeStyle, type BadgeTheme } from "./badge-options";
import { COIN_BOX, COIN_COLORS, SPARK_PATH } from "./coin";
import { formatTokens } from "./format";
import * as fa from "./font-awesome";

export { TEST_MARK };
export type { BadgeStyle, BadgeTheme };

// README badges. Text is drawn as Inter Tight outlines, so the badge looks the same on GitHub, npm and
// everywhere else (SVGs shown as images can't load web fonts).

export const INK = BADGE_BACKGROUNDS.dark;
export const LILAC = BADGE_BACKGROUNDS.lilac;
export const LILAC_SOFT = BADGE_BACKGROUNDS.mist;
export const IRIS = BADGE_BACKGROUNDS.iris;
export const IRIS_INK = "#4858cf";
export const PAPER = BADGE_BACKGROUNDS.paper;
export const SLATE = BADGE_BACKGROUNDS.slate;
export const WHITE = BADGE_BACKGROUNDS.light;

/**
 * Colour sets. `bg`/`fg` are the badge and its label; `chip`/`chipInk` the
 * token count; `edge` a hairline that keeps the shape visible on backgrounds of the same colour.
 */
export const THEMES = {
  dark: { bg: INK, fg: WHITE, chip: LILAC, chipInk: INK, edge: WHITE, edgeOpacity: 0.14 },
  light: { bg: WHITE, fg: INK, chip: LILAC_SOFT, chipInk: IRIS_INK, edge: INK, edgeOpacity: 0.14 },
  iris: { bg: IRIS, fg: WHITE, chip: WHITE, chipInk: IRIS_INK, edge: WHITE, edgeOpacity: 0.2 },
  lilac: { bg: LILAC, fg: INK, chip: INK, chipInk: WHITE, edge: INK, edgeOpacity: 0.1 },
  paper: { bg: PAPER, fg: INK, chip: WHITE, chipInk: IRIS_INK, edge: INK, edgeOpacity: 0.12 },
  slate: { bg: SLATE, fg: WHITE, chip: WHITE, chipInk: INK, edge: WHITE, edgeOpacity: 0.16 },
  mist: { bg: LILAC_SOFT, fg: INK, chip: IRIS_INK, chipInk: WHITE, edge: IRIS, edgeOpacity: 0.2 },
} as const satisfies Record<BadgeTheme, unknown>;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
export const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
export const n = (value: number) => String(Math.round(value * 100) / 100);

export type Run = { width: number; svg: (x: number, baseline: number, fill: string) => string };

/** Lays out `text` with real glyph advances (+ kerning and tracking in em). */
export function run(font: BadgeFont, text: string, size: number, tracking = 0): Run {
  const scale = size / font.unitsPerEm;
  const glyphs: { x: number; d: string }[] = [];
  let cursor = 0;
  for (let i = 0; i < text.length; i++) {
    const [advance, d] = font.glyphs[text[i]] ?? font.glyphs["?"];
    if (d) glyphs.push({ x: cursor, d });
    cursor += advance + (font.kern[text[i] + (text[i + 1] ?? "")] ?? 0);
    if (i < text.length - 1) cursor += tracking * font.unitsPerEm;
  }
  return {
    width: cursor * scale,
    svg: (x, baseline, fill) =>
      `<g transform="translate(${n(x)} ${n(baseline)}) scale(${scale})" fill="${fill}">${glyphs
        .map((g) => `<path transform="translate(${Math.round(g.x)} 0)" d="${g.d}"/>`)
        .join("")}</g>`,
  };
}

/** Baseline that centers capital letters of `size` vertically around `centerY`. */
export function baselineFor(font: BadgeFont, size: number, centerY: number) {
  return centerY + (font.capHeight / font.unitsPerEm) * size * 0.5;
}

/**
 * The logo, `size` wide, with its top left corner at `x`, `y`. Where the badge has the colour of the coin's ring or
 * rim, that part takes another one, so the coin keeps its shape.
 */
export function logo(x: number, y: number, size: number, bg: string) {
  const rim = bg === COIN_COLORS.rim ? IRIS_INK : COIN_COLORS.rim;
  const ring = bg === COIN_COLORS.ring ? WHITE : COIN_COLORS.ring;
  const scale = size / COIN_BOX.size;
  return (
    `<g transform="translate(${n(x - COIN_BOX.x * scale)} ${n(y - COIN_BOX.y * scale)}) scale(${scale})">` +
    `<circle cx="32" cy="35" r="26" fill="${rim}"/><circle cx="32" cy="30.5" r="26" fill="${ring}"/>` +
    `<circle cx="32" cy="30.5" r="20.5" fill="${COIN_COLORS.face}"/><path d="${SPARK_PATH}" fill="${COIN_COLORS.spark}"/></g>`
  );
}

/** Standalone SVGs cannot reference the site's icon components. Use the same filled paths and rotation. */
export function badgeIcon(name: "arrow-up-right" | "plus", x: number, y: number, size: number, color: string) {
  const icon = name === "plus" ? fa.plus : fa.arrowRight;
  const rotate = name === "plus" ? "" : " " + fa.diagonal;
  const left = x + ((512 - icon.width) * size) / 1024;
  return `<path transform="translate(${n(left)} ${n(y)}) scale(${size / 512})${rotate}" d="${icon.path}" fill="${color}"/>`;
}

export function wrap(width: number, height: number, title: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${height}" viewBox="0 0 ${n(width)} ${height}" role="img" aria-label="${title}"><title>${title}</title><!--! ${fa.credit} -->${body}</svg>`;
}

/** A rounded shape with its hairline edge. */
function shape(width: number, height: number, radius: number, t: (typeof THEMES)[BadgeTheme]) {
  return (
    `<rect width="${n(width)}" height="${height}" rx="${radius}" fill="${t.bg}"/>` +
    `<rect x=".5" y=".5" width="${n(width - 1)}" height="${height - 1}" rx="${radius - 0.5}" fill="none" stroke="${t.edge}" stroke-opacity="${t.edgeOpacity}"/>`
  );
}

/**
 * Large pill button: [ (logo)  Buy me AI tokens  (12M tokens) ]  or  [ (logo)  Buy me AI tokens ↗ ] with no support yet.
 */
function buttonBadge(count: string | null, t: (typeof THEMES)[BadgeTheme], titleText?: string): string {
  const h = 36;
  const tile = 24;
  const pad = 6;
  const label = run(INTER_TIGHT_600, "Buy me AI tokens", 14, -0.005);
  const labelX = pad + tile + 10;

  let width: number;
  let tail: string;
  if (count) {
    const chipText = run(INTER_TIGHT_700, count, 12.5, -0.005);
    const chipW = chipText.width + 22;
    const chipX = labelX + label.width + 12;
    width = chipX + chipW + pad;
    tail =
      `<rect x="${n(chipX)}" y="${pad}" width="${n(chipW)}" height="${tile}" rx="${tile / 2}" fill="${t.chip}"/>` +
      chipText.svg(chipX + 11, baselineFor(INTER_TIGHT_700, 12.5, h / 2), t.chipInk);
  } else {
    const arrowX = labelX + label.width + 7;
    width = arrowX + 11 + 15;
    tail = badgeIcon("arrow-up-right", arrowX, h / 2 - 5.5, 11, t.fg);
  }

  const title = esc(titleText ?? (count ? `Buy me AI tokens: ${count}` : "Buy me AI tokens"));
  return wrap(
    width,
    h,
    title,
    shape(width, h, h / 2, t) +
      logo(pad, h / 2 - tile / 2, tile, t.bg) +
      label.svg(labelX, baselineFor(INTER_TIGHT_600, 14, h / 2), t.fg) +
      tail,
  );
}

/**
 * Shields-height badge for badge rows: [ (logo) buy me AI tokens | 12M tokens ]. It always shows a count, starting at
 * "0M tokens" before the first support. `hidden`: the creator hides the numbers, so words take the count's place.
 */
function flatBadge(count: string | null, t: (typeof THEMES)[BadgeTheme], test: boolean, hidden = false): string {
  const h = 20;
  const shown = hidden ? "support my work" : count ?? `${test ? TEST_MARK : ""}${formatTokens(0)} tokens`;
  const label = run(INTER_TIGHT_600, "buy me AI tokens", 11, 0.005);
  const value = run(INTER_TIGHT_700, shown, 11, 0.005);
  const labelX = 4 + 12 + 5;
  const split = labelX + label.width + 7;
  const width = split + value.width + 14;

  const edge = (color: string, opacity: number) =>
    `<rect x=".5" y=".5" width="${n(width - 1)}" height="${h - 1}" rx="3.5" fill="none" stroke="${color}" stroke-opacity="${opacity}"/>`;
  // A white half with a white edge has no shape on a white README, so there it gets a dark hairline of its own.
  const valueEdge = t.chip === WHITE && t.edge === WHITE
    ? `<clipPath id="v"><rect x="${n(split)}" width="${n(width - split)}" height="${h}"/></clipPath><g clip-path="url(#v)">${edge(INK, 0.14)}</g>`
    : "";

  const title = esc(`buy me AI tokens: ${shown}`);
  return wrap(
    width,
    h,
    title,
    `<clipPath id="r"><rect width="${n(width)}" height="${h}" rx="4"/></clipPath>` +
      `<g clip-path="url(#r)"><rect width="${n(split)}" height="${h}" fill="${t.bg}"/><rect x="${n(split)}" width="${n(width - split)}" height="${h}" fill="${t.chip}"/></g>` +
      edge(t.edge, t.edgeOpacity) +
      valueEdge +
      logo(3.5, 3, 14, t.bg) +
      label.svg(labelX, baselineFor(INTER_TIGHT_600, 11, h / 2), t.fg) +
      value.svg(split + 7, baselineFor(INTER_TIGHT_700, 11, h / 2), t.chipInk),
  );
}

/** Medium pill like the landing page's: [ (logo) Buy me AI tokens | 12M ]. */
function pillBadge(count: string | null, t: (typeof THEMES)[BadgeTheme]): string {
  const h = 28;
  const tile = 20;
  const pad = 4;
  const label = run(INTER_TIGHT_600, "Buy me AI tokens", 12.5, -0.005);
  const labelX = pad + tile + 8;
  const value = count ? run(INTER_TIGHT_700, count.replace(/ tokens$/, ""), 12.5, -0.005) : null;
  const dividerX = labelX + label.width + 10;
  const width = value ? dividerX + 1 + 10 + value.width + 12 : labelX + label.width + 12;

  const title = esc(count ? `Buy me AI tokens: ${count}` : "Buy me AI tokens");
  return wrap(
    width,
    h,
    title,
    shape(width, h, h / 2, t) +
      logo(pad, h / 2 - tile / 2, tile, t.bg) +
      label.svg(labelX, baselineFor(INTER_TIGHT_600, 12.5, h / 2), t.fg) +
      (value
        ? `<rect x="${n(dividerX)}" y="8" width="1" height="12" fill="${t.fg}" fill-opacity=".25"/>` +
          value.svg(dividerX + 11, baselineFor(INTER_TIGHT_700, 12.5, h / 2), t.fg)
        : ""),
  );
}

/** `count` is e.g. "12M tokens", or null when the creator hasn't received support yet. `test` marks the flat badge's zero label. */
export function renderBadge(count: string | null, style: BadgeStyle = "button", theme: BadgeTheme = "dark", test = false): string {
  const t = THEMES[theme];
  return style === "flat" ? flatBadge(count, t, test) : style === "pill" ? pillBadge(count, t) : buttonBadge(count, t);
}

/**
 * Goal progress in the button layout: [ (logo)  Buy me AI tokens  (12M / 50M) ]. `reached` and `goal` are millions of
 * tokens. The exact percentage is in the title. With no goal it falls back to the regular button badge, with the
 * token count.
 */
export function goalBadge(reached: number, goal: number, theme: BadgeTheme = "dark", count: string | null = null, test = false): string {
  const t = THEMES[theme];
  if (goal <= 0) return buttonBadge(count, t);
  const amounts = `${test ? TEST_MARK : ""}${formatTokens(reached)} / ${formatTokens(goal)}`;
  const percent = Math.floor((reached / goal) * 100);
  return buttonBadge(amounts, t, `Buy me AI tokens: ${percent}% of goal (${amounts} tokens)`);
}

/** The badge of a creator who hides the numbers: no count in any style. Goal and supporters badges show the button. */
export function numberlessBadge(style: BadgeStyle, theme: BadgeTheme = "dark"): string {
  if (style === "flat") return flatBadge(null, THEMES[theme], false, true);
  return renderBadge(null, style === "pill" ? "pill" : "button", theme);
}

/** Button layout with a supporter count in the chip: [ (logo)  Buy me AI tokens  (12 supporters) ]. */
export function supportersBadge(supporters: number, theme: BadgeTheme = "dark", test = false): string {
  const t = THEMES[theme];
  return buttonBadge(`${test ? TEST_MARK : ""}${supporters} supporter${supporters === 1 ? "" : "s"}`, t);
}
