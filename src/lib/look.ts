// The look a creator gives their own page, part by part: colours, fonts, corners, borders, shadows and buttons, never sizes. Only values from here are stored, and only
// colours worked out here reach the page, so nothing a creator sends is ever written into CSS as they typed it.
//
// A creator picks backgrounds and an accent, never a text colour. For the light and the dark theme each, a picked colour
// that would make text hard to read is moved to the nearest one that doesn't, and every other colour follows from it.

import { PAGE_COLORS } from "./palette";

/** What can be picked from a short list. Each becomes a data attribute of the same name; globals.css has what it does. */
export const LOOK_CHOICES = {
  font: ["default", "serif", "mono"],
  titles: ["default", "serif", "mono"],
  photo: ["default", "square", "circle"],
  corners: ["default", "square", "round"],
  edges: ["default", "none", "strong"],
  shadows: ["default", "none", "lifted"],
  buttons: ["default", "soft", "outline"],
  shape: ["default", "rounded", "square"],
} as const;
export type LookChoice = keyof typeof LOOK_CHOICES;
const CHOICES = Object.keys(LOOK_CHOICES) as LookChoice[];
export const LOOK_COLORS = ["accent", "background", "background2", "title", "surface", "goal", "button"] as const;
export type LookColor = (typeof LOOK_COLORS)[number];

/** What a creator changed. A key that is missing is the site's own. */
export type Look = Partial<Record<LookColor, string>> & {
  [K in LookChoice]?: Exclude<(typeof LOOK_CHOICES)[K][number], "default">;
};
type Mode = "light" | "dark";

const HEX = /^#[0-9a-f]{6}$/;

/** "#ABC", "abc" or "#aabbcc" as #aabbcc, or null when it isn't a colour. */
export function parseHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let hex = value.trim().toLowerCase().replace(/^#?/, "#");
  if (/^#[0-9a-f]{3}$/.test(hex)) hex = `#${[...hex.slice(1)].map((c) => c + c).join("")}`;
  return HEX.test(hex) ? hex : null;
}

/** Keeps what is valid and drops the rest. Null when nothing is left, which is the site's own look. */
export function parseLook(value: unknown): Look | null {
  let raw = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof raw !== "object" || raw === null) return null;
  const from = raw as Record<string, unknown>;
  const look: Look = {};
  for (const key of LOOK_COLORS) {
    const hex = parseHex(from[key]);
    if (hex) look[key] = hex;
  }
  // The second colour of a gradient means nothing without the first.
  if (!look.background) delete look.background2;
  for (const key of CHOICES) {
    const picked = (LOOK_CHOICES[key] as readonly unknown[]).indexOf(from[key]);
    if (picked > 0) Object.assign(look, { [key]: from[key] });
  }
  return Object.keys(look).length ? look : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Colour maths: WCAG contrast, and OKLCH, where changing the lightness keeps the hue.

type Lch = { l: number; c: number; h: number };
const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const hexOf = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function toLch(hex: string): Lch {
  const [r, g, b] = channels(hex).map(toLinear);
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) };
}

/** The colour as hex, with as much of its chroma as a screen can show at that lightness. */
function fromLch({ l, c, h }: Lch): string {
  for (let chroma = c; ; chroma -= 0.005) {
    const x = Math.max(0, chroma) * Math.cos(h);
    const y = Math.max(0, chroma) * Math.sin(h);
    const [L, M, S] = [l + 0.3963377774 * x + 0.2158037573 * y, l - 0.1055613458 * x - 0.0638541728 * y, l - 0.0894841775 * x - 1.291485548 * y].map((v) => v ** 3);
    const rgb = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ];
    if (chroma <= 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) return hexOf(rgb.map((v) => fromLinear(Math.max(0, v))));
  }
}

/** `amount` of `over` on top of `base`. */
function mix(base: string, over: string, amount: number): string {
  const [a, b] = [channels(base), channels(over)];
  return hexOf(a.map((v, i) => v + (b[i] - v) * amount));
}

/** `hex` when it passes, or else the nearest lightness of the same colour that does. */
function nearest(hex: string, passes: (hex: string) => boolean): string {
  if (passes(hex)) return hex;
  const { l, c, h } = toLch(hex);
  for (let step = 0.01; step <= 1; step += 0.01) {
    for (const moved of [l + step, l - step]) {
      if (moved < 0 || moved > 1) continue;
      const candidate = fromLch({ l: moved, c, h });
      if (passes(candidate)) return candidate;
    }
  }
  return [PAGE_COLORS.light.ink, PAGE_COLORS.dark.ink].find(passes) ?? hex;
}

const readable = (on: string[], ratio: number) => (hex: string) => on.every((ground) => contrast(hex, ground) >= ratio);
const labelOn = (fill: string, mode: { light: string; dark: string }) => (contrast(mode.light, fill) >= contrast(mode.dark, fill) ? mode.light : mode.dark);

// ---------------------------------------------------------------------------------------------------------------------

/** Text needs 4.5:1 (WCAG AA). A little over, because the browser and rounding take some. */
const TEXT = 4.6;
/** Edges and icons need 3:1. */
const EDGE = 3.1;
/** How light a surface has to be in the light theme, and how dark in the dark one, for every text colour of the site. */
const LIGHTEST = 0.8;
const DARKEST = 0.04;
/** Where a colour that has to move ends up: a bit past the limit, so a pastel turns deep in the dark theme, not muddy. */
const MOVED = { light: 0.84, dark: 0.014 };

/** How far a page or a card may go for text to stay readable on it. A colour past that is moved. */
function ground(hex: string, mode: Mode): string {
  const passes = (limit: number) => (c: string) => (mode === "light" ? luminance(c) >= limit : luminance(c) <= limit);
  return passes(mode === "light" ? LIGHTEST : DARKEST)(hex) ? hex : nearest(hex, passes(MOVED[mode]));
}

/** The page's colour tokens (theme.css) for one theme. Only what the look changes. */
export function lookTokens(look: Look, mode: Mode): Record<string, string> {
  const base = PAGE_COLORS[mode];
  const light = mode === "light";
  const labels = { light: PAGE_COLORS.light["on-primary"], dark: PAGE_COLORS.light.ink };

  const tokens: Record<string, string> = {};
  const paper = look.background ? ground(look.background, mode) : base.paper;
  const end = look.background2 ? ground(look.background2, mode) : paper;
  // Without a card colour of their own the cards are a step lighter than the page, as on the rest of the site.
  const surface = look.surface ? ground(look.surface, mode) : look.background ? mix(paper, labels.light, light ? 0.5 : 0.05) : base.surface;
  let tile: string = base.tile;
  if (look.background || look.surface) {
    const shade = (amount: number) => mix(surface, base.ink, amount);
    tile = shade(light ? 0.05 : 0.07);
    Object.assign(tokens, {
      paper, surface, tile, raised: surface, "raised-edge": shade(0.1), "tile-active": light ? mix(surface, labels.light, 0.6) : shade(0.14),
      track: shade(0.12), line: shade(light ? 0.14 : 0.1), "button-edge": shade(0.3), "button-hover-edge": shade(0.5),
    });
    if (look.background2) tokens["paper-end"] = end;
  }

  // The accent, or the site's own on the creator's surfaces. The site's dark theme has none: there it is white and gray.
  const own = look.accent;
  const plain = !own && !light;
  const tint = plain ? base.ink : (own ?? base.primary);
  const lilacSoft = mix(surface, tint, plain ? 0.05 : 0.12);
  const selected = mix(surface, own ?? base.primary, 0.12);
  const grounds = [paper, end, surface, tile, lilacSoft, selected];
  const text = (hex: string, on = grounds) => nearest(hex, readable(on, TEXT));
  const edge = (hex: string) => nearest(hex, readable([paper, end, surface, selected], EDGE));

  if (own || look.background || look.surface) {
    const accentText = text(plain ? base.ink : tint);
    Object.assign(tokens, {
      muted: text(base.muted), prose: text(mix(surface, base.ink, 0.75)), placeholder: text(base.placeholder),
      "field-edge": edge(base["field-edge"]), "field-hover-edge": edge(base["field-hover-edge"]),
      lilac: nearest(mix(surface, tint, plain ? 0.09 : 0.28), readable([base.ink], TEXT)), "lilac-soft": lilacSoft, "accent-text": accentText,
      "link-hover": plain ? text(base["link-hover"]) : accentText,
      "selected-bg": selected, "selected-edge": edge(own ?? base["selected-edge"]), "selected-text": text(own ?? base["selected-text"]),
      focus: edge(own ?? base.focus), "list-marker": edge(own ?? base.primary),
    });
  }
  if (look.title) tokens.title = text(look.title, [paper, end, surface]);

  // A filled button keeps the very colour that was picked while its label can be read and it stands out from the card. A
  // black one turns light in the dark theme (and the other way round), as the site's own buttons do.
  const hasLabel = (fill: string) => contrast(labelOn(fill, labels), fill) >= TEXT;
  const filled = (picked: string) => {
    const { l, c, h } = toLch(picked);
    const standsOut = (fill: string) => contrast(fill, surface) >= 1.2 && hasLabel(fill);
    const fill = nearest(!standsOut(picked) && c < 0.04 ? fromLch({ l: 1 - l, c, h }) : picked, standsOut);
    const label = labelOn(fill, labels);
    const from = toLch(fill);
    const shift = label === labels.light ? -0.05 : 0.05;
    const hover = nearest(fromLch({ ...from, l: Math.min(1, Math.max(0, from.l + shift)) }), (hex) => contrast(label, hex) >= TEXT);
    return { fill, hover, label };
  };
  if (own) {
    const { fill, hover, label } = filled(own);
    Object.assign(tokens, { primary: fill, "primary-hover": hover, "on-primary": label });
  }
  const button = look.button ?? own;
  if (look.buttons) {
    // The other two styles are the button's colour as text, on a tint of it or on the card itself.
    const color = button ?? tint;
    const [fill, hover] = look.buttons === "soft" ? [mix(surface, color, 0.16), mix(surface, color, 0.24)] : [surface, mix(surface, color, 0.1)];
    Object.assign(tokens, { brand: fill, "brand-hover": hover, "on-brand": text(color, [fill, hover]) });
  } else if (button) {
    const { fill, hover, label } = filled(button);
    Object.assign(tokens, { brand: fill, "brand-hover": hover, "on-brand": label });
  }

  // The goal's card is dark in both themes, so its bar and its small text are measured against that.
  if (own || look.goal) {
    const night = look.goal ? ground(look.goal, "dark") : base.night;
    const [nightTile, nightTrack] = look.goal ? [mix(night, labels.light, 0.08), mix(night, labels.dark, 0.4)] : [base["night-tile"], base["night-track"]];
    if (look.goal) {
      Object.assign(tokens, {
        night, "night-tile": nightTile, "night-track": nightTrack, "night-line": mix(night, labels.light, 0.1),
        "night-muted": nearest(PAGE_COLORS.dark.muted, readable([night, nightTile], TEXT)),
      });
    }
    const fuel = nearest(own ?? base.fuel, (hex) => readable([night, nightTrack], EDGE)(hex) && hasLabel(hex));
    Object.assign(tokens, { fuel, "on-fuel": labelOn(fuel, labels), "fuel-text": nearest(own ?? base["fuel-text"], readable([night, nightTile], TEXT)) });
  }
  return tokens;
}

const declarations = (values: Record<string, string>) => Object.entries(values).map(([name, value]) => `${name}:${value}`).join(";");

/** The colours of a look as CSS, for everything inside `.creator-look`. Everything else about it is in globals.css. */
export function lookCss(look: Look | null): string {
  if (!look || (!look.buttons && !LOOK_COLORS.some((key) => look[key]))) return "";
  const colors = (mode: Mode) => declarations(Object.fromEntries(Object.entries(lookTokens(look, mode)).map(([name, hex]) => [`--color-${name}`, hex])));
  const dark = colors("dark");
  return `.creator-look{${colors("light")}${look.background2 ? ";background-image:linear-gradient(var(--color-paper),var(--color-paper-end))" : ""}}html[data-theme="dark"] .creator-look{${dark}}@media (prefers-color-scheme:dark){html:not([data-theme]) .creator-look{${dark}}}`;
}

/** The attributes that globals.css goes by: `data-font="serif"` and so on, and which parts have a colour of their own. */
export function lookAttributes(look: Look | null): Record<string, string | undefined> {
  if (!look) return {};
  return {
    ...Object.fromEntries(CHOICES.map((key) => [`data-${key}`, look[key]])),
    "data-title": look.title && "",
    "data-goal": look.goal && "",
  };
}

const GROUNDS = { background: "paper", background2: "paper-end", surface: "surface", goal: "night" } as const;

/** True when a picked background had to change a lot for one of the themes, so the editor can say so. */
export function lookMoved(look: Look, key: LookColor, mode: Mode): boolean {
  const picked = look[key];
  if (!picked || !(key in GROUNDS)) return false;
  const shown = lookTokens(look, mode)[GROUNDS[key as keyof typeof GROUNDS]];
  return shown !== undefined && Math.abs(toLch(picked).l - toLch(shown).l) > 0.05;
}
