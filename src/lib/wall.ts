import { INTER_TIGHT_600, INTER_TIGHT_700, type BadgeFont } from "./badge-font";
import { badgeIcon, baselineFor, esc, logo, n, run, wrap, type Run } from "./badge";
import { PALETTE } from "./palette";
import { TEST_MARK, type WallTheme } from "./badge-options";
import { compactNumber, formatTokens, initials, oneLine } from "./format";

export type { WallTheme };

// The README supporter wall: a card with the creator's recent supporters by name, the totals and a button.
//
//   ┌──────────────────────────────────────────────┐
//   │ (logo) Supported by 14 people     [ 42M tokens ]│
//   │ [GH] Grace Hopper         [LI] Linus          │
//   │ [AD] Ada                  [MA] Margaret       │
//   │ [KE] Ken                  [+] 9 more supporters│
//   │ ───────────────────────────────────────────── │
//   │ [ Buy me AI tokens ↗ ]     buymeatokens.com/maya│
//   └──────────────────────────────────────────────┘
//
// Like the badges, text is drawn as Inter Tight outlines so it looks the same everywhere. A supporter name with a
// character the embedded font doesn't have (CJK, emoji, …) is written as plain SVG text in the viewer's system font,
// and shortened with an estimate of its width instead.

const W = 480;
const PAD = 20;
const GAP = 16;
const COL_W = (W - 2 * PAD - GAP) / 2;
/** Name cells, the "+N more" cell included. */
const CELLS = 6;
const ROW_H = 40;
/** The site's smallest avatar: 32px with 8px corners and 11px initials. */
const FACE = 32;
const FACE_GAP = 8;
const FALLBACK_FONT = "'Inter Tight',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const { light: L, dark: D } = PALETTE;
/**
 * The site's tokens by role, light or dark. `faces` are the tiles behind supporters' initials on the creator page
 * (SupporterAvatar in src/components/creator-profile.tsx), in the same order.
 */
const THEMES = {
  light: {
    bg: L.surface, fg: L.ink, muted: L.muted, line: L.line, chip: L["lilac-soft"], chipInk: L["accent-text"], cta: L.action, ctaInk: L["on-action"],
    faces: [[L.lilac, L.ink], [L.fuel, L["on-fuel"]], [L.action, L["on-action"]], [L.primary, L["on-primary"]], [L["lilac-soft"], L["accent-text"]]],
  },
  dark: {
    bg: D.surface, fg: D.ink, muted: D.muted, line: D.line, chip: D["lilac-soft"], chipInk: D["accent-text"], cta: D.action, ctaInk: D["on-action"],
    faces: [[D.lilac, D.ink], [D["primary-hover"], D["on-primary"]], [D.action, D["on-action"]], [D.primary, D["on-primary"]], [D["lilac-soft"], D["accent-text"]]],
  },
} as const satisfies Record<WallTheme, unknown>;

/** Picks a supporter's tile the way the creator page does, so they have the same one in both places. */
function faceOf(name: string, theme: WallTheme) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return THEMES[theme].faces[hash % THEMES[theme].faces.length];
}

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const graphemes = (text: string) => Array.from(segmenter.segment(text), (s) => s.segment);

/** True when every character has an outline in the embedded font. */
function drawable(font: BadgeFont, text: string): boolean {
  return Array.from(text).every((ch) => ch.length === 1 && font.glyphs[ch]);
}

/** An emoji or a flag, also where it is several code points long. */
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/**
 * Rough width of one character in a system font. Wide scripts take about a full em. Emoji take more than that
 * (about 1.25em in Noto Color Emoji), so they count as 1.4em and a row of them stays inside its column.
 */
function approxWidth(g: string, size: number): number {
  if (EMOJI.test(g)) return size * 1.4;
  const cp = g.codePointAt(0) ?? 0;
  const wide = (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0x1f000 && cp <= 0x1faff) || (cp >= 0x20000 && cp <= 0x3fffd);
  return size * (wide ? 1.05 : 0.6);
}

/** A line of 600-weight text that fits `maxWidth`, shortened with "…" if needed. */
function fitted(text: string, size: number, maxWidth: number): Run {
  const font = INTER_TIGHT_600;
  if (drawable(font, text)) {
    const whole = run(font, text, size);
    if (whole.width <= maxWidth) return whole;
    const chars = Array.from(text);
    for (let k = chars.length - 1; k > 0; k--) {
      const cut = run(font, `${chars.slice(0, k).join("").trimEnd()}…`, size);
      if (cut.width <= maxWidth) return cut;
    }
    return run(font, "…", size);
  }
  const parts = graphemes(text);
  const total = parts.reduce((sum, g) => sum + approxWidth(g, size), 0);
  let shown = text;
  let width = total;
  if (total > maxWidth) {
    const ellipsis = approxWidth("…", size);
    shown = "";
    width = ellipsis;
    for (const g of parts) {
      const w = approxWidth(g, size);
      if (width + w > maxWidth) break;
      shown += g;
      width += w;
    }
    shown = `${shown.trimEnd()}…`;
  }
  return {
    width,
    svg: (x, baseline, fill) =>
      `<text x="${n(x)}" y="${n(baseline)}" font-family="${FALLBACK_FONT}" font-size="${size}" font-weight="600" fill="${fill}">${esc(shown)}</text>`,
  };
}

/** A supporter's initials in the middle of their tile, bold like the site's avatars. */
function centered(text: string, size: number, cx: number, cy: number, fill: string): string {
  // The bold outlines have no accented letters; the semibold ones do.
  const font = drawable(INTER_TIGHT_700, text) ? INTER_TIGHT_700 : INTER_TIGHT_600;
  if (drawable(font, text)) {
    const r = run(font, text, size);
    return r.svg(cx - r.width / 2, baselineFor(font, size, cy), fill);
  }
  return `<text x="${n(cx)}" y="${n(baselineFor(font, size, cy))}" text-anchor="middle" font-family="${FALLBACK_FONT}" font-size="${size}" font-weight="700" fill="${fill}">${esc(text)}</text>`;
}

export type WallData = {
  /** Distinct named supporters plus anonymous payments. */
  people: number;
  units: number;
  /** Recent supporter names, newest first. */
  names: string[];
  /** The creator hides the numbers: no count or total is drawn, and no words that say there are no supporters. */
  hideNumbers?: boolean;
};

/** `page` is the address shown in the footer, e.g. "buymeatokens.com/maya"; `test` marks the total as test support. */
export function renderWall(data: WallData, theme: WallTheme = "light", page = "buymeatokens.com", test = false): string {
  const t = THEMES[theme];
  const names = data.names.map((name) => oneLine(name, 60)).filter(Boolean);
  const people = Math.max(data.people, names.length);
  let shown = names.slice(0, CELLS);
  if (people > shown.length && shown.length === CELLS) shown = shown.slice(0, CELLS - 1);
  const more = people - shown.length;

  const parts: string[] = [];
  const headY = PAD + 12;

  // Header: the logo, the headline and the token total.
  parts.push(logo(PAD, headY - 12, 24, t.bg));
  const headline = data.hideNumbers
    ? people === 0 ? "Support my work" : "Thank you to my supporters"
    : people === 0 ? "Be the first supporter" : `Supported by ${people.toLocaleString("en-US")} ${people === 1 ? "person" : "people"}`;
  parts.push(run(INTER_TIGHT_700, headline, 16).svg(PAD + 24 + 8, baselineFor(INTER_TIGHT_700, 16, headY), t.fg));
  if (people > 0 && !data.hideNumbers) {
    const chip = run(INTER_TIGHT_700, `${test ? TEST_MARK : ""}${formatTokens(data.units)} tokens`, 12);
    const chipW = chip.width + 24;
    const chipX = W - PAD - chipW;
    parts.push(`<rect x="${n(chipX)}" y="${headY - 12}" width="${n(chipW)}" height="24" rx="12" fill="${t.chip}"/>`);
    parts.push(chip.svg(chipX + 12, baselineFor(INTER_TIGHT_700, 12, headY), t.chipInk));
  }

  // Body: names in two columns, or one line when there are none to show.
  const bodyY = PAD + 24 + 16;
  let bodyBottom: number;
  if (shown.length > 0) {
    const cells = shown.length + (more > 0 ? 1 : 0);
    const tile = (x: number, cy: number, fill: string) => `<rect x="${n(x)}" y="${n(cy - FACE / 2)}" width="${FACE}" height="${FACE}" rx="8" fill="${fill}"/>`;
    shown.forEach((name, i) => {
      const x = PAD + (i % 2) * (COL_W + GAP);
      const cy = bodyY + Math.floor(i / 2) * ROW_H + FACE / 2;
      const [fill, ink] = faceOf(name, theme);
      parts.push(tile(x, cy, fill));
      parts.push(centered(initials(name), 11, x + FACE / 2, cy, ink));
      parts.push(fitted(name, 14, COL_W - FACE - FACE_GAP).svg(x + FACE + FACE_GAP, baselineFor(INTER_TIGHT_600, 14, cy), t.fg));
    });
    if (more > 0) {
      const i = shown.length;
      const x = PAD + (i % 2) * (COL_W + GAP);
      const cy = bodyY + Math.floor(i / 2) * ROW_H + FACE / 2;
      parts.push(tile(x, cy, t.chip));
      parts.push(badgeIcon("plus", x + FACE / 2 - 6, cy - 6, 12, t.chipInk));
      const label = data.hideNumbers ? "More supporters" : `${compactNumber(more)} more ${more === 1 ? "supporter" : "supporters"}`;
      parts.push(run(INTER_TIGHT_600, label, 14).svg(x + FACE + FACE_GAP, baselineFor(INTER_TIGHT_600, 14, cy), t.muted));
    }
    bodyBottom = bodyY + (Math.ceil(cells / 2) - 1) * ROW_H + FACE;
  } else {
    const line = people === 0 ? "Fund the AI tokens that build this project." : "Every one of them chose to stay anonymous.";
    parts.push(run(INTER_TIGHT_600, line, 14).svg(PAD, baselineFor(INTER_TIGHT_600, 14, bodyY + 10), t.muted));
    bodyBottom = bodyY + 20;
  }

  // Footer: a hairline, the button (Button's sm) and the page address.
  const lineY = bodyBottom + 16;
  parts.push(`<rect x="${PAD}" y="${n(lineY)}" width="${W - 2 * PAD}" height="1" fill="${t.line}"/>`);
  const ctaY = lineY + 1 + 16;
  const ctaH = 40;
  const label = run(INTER_TIGHT_600, "Buy me AI tokens", 13);
  const ctaW = 16 + label.width + 8 + 12 + 16;
  parts.push(`<rect x="${PAD}" y="${n(ctaY)}" width="${n(ctaW)}" height="${ctaH}" rx="${ctaH / 2}" fill="${t.cta}"/>`);
  parts.push(label.svg(PAD + 16, baselineFor(INTER_TIGHT_600, 13, ctaY + ctaH / 2), t.ctaInk));
  parts.push(badgeIcon("arrow-up-right", PAD + 16 + label.width + 8, ctaY + ctaH / 2 - 6, 12, t.ctaInk));
  const address = fitted(page, 12, W - 2 * PAD - ctaW - 16);
  parts.push(address.svg(W - PAD - address.width, baselineFor(INTER_TIGHT_600, 12, ctaY + ctaH / 2), t.muted));

  const h = Math.round(ctaY + ctaH + PAD);
  const card =
    `<rect width="${W}" height="${h}" rx="16" fill="${t.bg}"/>` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="15.5" fill="none" stroke="${t.line}"/>`;
  const said = test ? `Test mode. ${headline}` : headline;
  const summary = people === 0
    ? data.hideNumbers ? "Buy me AI tokens" : "Be the first to buy me AI tokens"
    : shown.length === 0
      ? said
      : `${said}: ${[...shown, ...(more > 0 ? [data.hideNumbers ? "and more" : `${more} more`] : [])].join(", ")}`;
  return wrap(W, h, esc(summary), card + parts.join(""));
}
