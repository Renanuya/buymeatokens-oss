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
