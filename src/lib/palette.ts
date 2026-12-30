/**
 * The site's colours for what is drawn outside its pages, where theme.css can't be read: emails, link previews, README
 * badges and the supporter wall.
 * The names are theme.css's `--color-*` tokens. The light values are those of `.preview-light`, for pieces that lie on
 * other people's white pages. Don't pick a colour here: change theme.css, then copy it. tests/palette.test.ts fails
 * when the two differ.
 */
export const PALETTE = {
  light: {
    paper: "#f5f5f7",
    surface: "#ffffff",
    tile: "#f5f5f7",
    line: "#e3e3e8",
    ink: "#1c1c1e",
    muted: "#5a5a5f",
    "accent-text": "#4150cf",
    action: "#1c1c1e",
    "on-action": "#ffffff",
    iris: "#5b6cf2",
    lilac: "#cdd2fb",
    "lilac-soft": "#e9ebfc",
    fuel: "#aeb8fa",
    "on-fuel": "#1c1c1e",
    primary: "#5465ee",
    "primary-hover": "#4858cf",
    "on-primary": "#ffffff",
  },
  dark: {
    paper: "#090909",
    surface: "#111111",
    tile: "#1c1c1c",
    "tile-active": "#2c2c2c",
    line: "#1f1f1f",
    ink: "#ffffff",
    muted: "#919191",
    "accent-text": "#ffffff",
    action: "#ffffff",
    "on-action": "#000000",
    lilac: "#242424",
    "lilac-soft": "#1b1b1b",
    primary: "#5465ee",
    "primary-hover": "#4858cf",
    "on-primary": "#ffffff",
  },
} as const;

/**
 * The colours of the site's own pages that a creator's look is worked out from (src/lib/look.ts). Unlike PALETTE.light
 * these are the page's own light values, not `.preview-light`'s. `night-tile` and `night-track` are `.on-night`'s.
 */
export const PAGE_COLORS = {
  light: {
    paper: "#e6e6e8",
    surface: "#f3f3f5",
    tile: "#e6e6e8",
    ink: "#1c1c1e",
    muted: "#5a5a5f",
    placeholder: "#606065",
    "link-hover": "#4150cf",
    "field-edge": "#828286",
    "field-hover-edge": "#77777b",
    "selected-edge": "#4858cf",
    "selected-text": "#4150cf",
    focus: "#5465ee",
    primary: "#5465ee",
    "on-primary": "#ffffff",
    fuel: "#aeb8fa",
    "fuel-text": "#aeb8fa",
    night: "#242427",
    "night-tile": "#333333",
    "night-track": "#1c1c1c",
  },
  dark: {
    paper: "#090909",
    surface: "#111111",
    tile: "#1c1c1c",
    ink: "#ffffff",
    muted: "#919191",
    placeholder: "#8a8a8a",
    "link-hover": "#b5b5b5",
    "field-edge": "#636363",
    "field-hover-edge": "#8a8a8a",
    "selected-edge": "#aeb8fa",
    "selected-text": "#cdd2fb",
    focus: "#cdd2fb",
    primary: "#5465ee",
    "on-primary": "#ffffff",
    fuel: "#5b6cf2",
    "fuel-text": "#aeb8fa",
    night: "#111111",
    "night-tile": "#1c1c1c",
    "night-track": "#1c1c1c",
  },
} as const;
