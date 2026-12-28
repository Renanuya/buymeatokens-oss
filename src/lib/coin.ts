// The logo, the token coin from the homepage headline: the only place its shapes and colours are written down.
// Everything drawn by code reads this file. Files that can't (the site icons, public/images/logo.png, the logo in
// public/widget.js, .github/assets) are written from it: after a change here, run `npm run logo`.
// tests/logo.test.ts fails when one of them is out of date.
// No imports, so scripts/build-logo.ts can use it as is.

export const SPARK_PATH =
  "M32 17.5C32.8 24.7 37.8 29.7 45 30.5C37.8 31.3 32.8 36.3 32 43.5C31.2 36.3 26.2 31.3 19 30.5C26.2 29.7 31.2 24.7 32 17.5Z";

/** A square cut close around the coin, which is drawn on a 64×64 grid with room to spare. */
export const COIN_VIEW_BOX = "3.75 4.5 56.5 56.5";

/** The coin's fixed colours, for places without the site's theme. On the site they are the theme's coin colours. */
export const COIN_COLORS = { rim: "#5b6cf2", ring: "#cdd2fb", face: "#dfe3fd", spark: "#1c1c1e" } as const;

export type CoinPart = keyof typeof COIN_COLORS;

/** The coin's discs from back to front. The spark (SPARK_PATH) goes on top. */
export const COIN_DISCS = [
  { part: "rim", cx: 32, cy: 35, r: 26 },
  { part: "ring", cx: 32, cy: 30.5, r: 26 },
  { part: "face", cx: 32, cy: 30.5, r: 20.5 },
] as const satisfies readonly { part: CoinPart; cx: number; cy: number; r: number }[];

/** The coin as an SVG file. */
export function coinSvg() {
  const discs = COIN_DISCS.map((d) => `  <circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${COIN_COLORS[d.part]}"/>\n`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${COIN_VIEW_BOX}">\n${discs}  <path d="${SPARK_PATH}" fill="${COIN_COLORS.spark}"/>\n</svg>\n`;
}

/** The flat coin's shapes, for READMEs: one disc with an iris border (64 wide in all) and the spark, larger than on the 3D coin. */
export function flatCoin(disc: string = COIN_COLORS.ring) {
  return (
    `<circle cx="32" cy="32" r="29.5" fill="${disc}" stroke="${COIN_COLORS.rim}" stroke-width="5"/>` +
    `<path transform="translate(32 32) scale(1.45) translate(-32 -30.5)" d="${SPARK_PATH}" fill="${COIN_COLORS.spark}"/>`
  );
}

/** The flat coin as an SVG file. */
export const flatCoinSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 64 64" fill="none">${flatCoin()}</svg>\n`;
