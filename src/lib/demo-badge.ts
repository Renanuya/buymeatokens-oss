import type { BadgeStyle, BadgeTheme } from "./badge-options";
import { formatTokens } from "./format";

// The README badge under the homepage demo. It is drawn by renderBadge (src/lib/badge.ts), like every creator's badge.
// Kept apart from the demo card so the server can draw the first one without sending the badge font with the page.

/** What the badge shows before the demo payment, in millions of AI tokens. */
export const DEMO_BADGE_START = 128;

/** What renderBadge draws for a total. The light badge, because the demo's panel is dark in both themes. */
export const demoBadge = (units: number): [count: string, style: BadgeStyle, theme: BadgeTheme] => [
  `${formatTokens(units)} tokens`,
  "button",
  "light",
];
