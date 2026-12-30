// README badge choices, kept apart from the renderer (src/lib/badge.ts) so the page that picks a badge doesn't
// load the embedded font.
import { PALETTE } from "./palette";

export const BADGE_STYLES = ["button", "flat", "pill", "goal", "supporters"] as const;
export type BadgeStyle = (typeof BADGE_STYLES)[number];

export const BADGE_THEMES = ["dark", "light", "iris", "lilac", "paper", "slate", "mist"] as const;
export type BadgeTheme = (typeof BADGE_THEMES)[number];

/** Goes before a total that is test support, wherever it leaves the site, so nobody reads it as real money. */
export const TEST_MARK = "Test ";

/** The theme's own colours, but for slate and mist: those two exist only as badge colours that creators can pick. */
export const BADGE_BACKGROUNDS = {
  dark: PALETTE.light.ink,
  light: PALETTE.light.surface,
  iris: PALETTE.light.iris,
  lilac: PALETTE.light.lilac,
  paper: PALETTE.light.paper,
  slate: "#66666b",
  mist: "#eef0fe",
} as const satisfies Record<BadgeTheme, string>;

export function parseBadgeStyle(value: string | null): BadgeStyle {
  return (BADGE_STYLES as readonly string[]).includes(value ?? "") ? (value as BadgeStyle) : "button";
}

export function parseBadgeTheme(value: string | null): BadgeTheme {
  return (BADGE_THEMES as readonly string[]).includes(value ?? "") ? (value as BadgeTheme) : "dark";
}

/** The query string for a badge URL, leaving out the defaults so the plain URL keeps working. */
export function badgeQuery(style: BadgeStyle, theme: BadgeTheme): string {
  const params = new URLSearchParams();
  if (style !== "button") params.set("style", style);
  if (theme !== "dark") params.set("theme", theme);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The badge's Markdown, as the builder copies it and "Add to README" commits it. ?ref=badge credits its visits. */
export function badgeMarkdown({ base, username, style, theme }: { base: string; username: string; style: BadgeStyle; theme: BadgeTheme }): string {
  return `[![Buy me AI tokens](${base}/api/badge/${username}${badgeQuery(style, theme)})](${base}/${username}?ref=badge)`;
}

/** The README supporter wall (src/lib/wall.ts) comes in two colours; README snippets can pick one per GitHub theme. */
export const WALL_THEMES = ["light", "dark"] as const;
export type WallTheme = (typeof WALL_THEMES)[number];

export function parseWallTheme(value: string | null): WallTheme {
  return value === "dark" ? "dark" : "light";
}
