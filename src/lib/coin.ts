// The logo: the token coin from the homepage headline, as plain shapes. Badges, link previews and the site icon
// can't read the site's theme, so they use these fixed colours; on the site itself, see LogoMark.

export const SPARK_PATH =
  "M32 17.5C32.8 24.7 37.8 29.7 45 30.5C37.8 31.3 32.8 36.3 32 43.5C31.2 36.3 26.2 31.3 19 30.5C26.2 29.7 31.2 24.7 32 17.5Z";

/** A square cut close around the coin, which is drawn on a 64×64 grid with room to spare. */
export const COIN_BOX = { x: 3.75, y: 4.5, size: 56.5 } as const;
export const COIN_VIEW_BOX = `${COIN_BOX.x} ${COIN_BOX.y} ${COIN_BOX.size} ${COIN_BOX.size}`;

export const COIN_COLORS = { rim: "#5b6cf2", ring: "#cdd2fb", face: "#dfe3fd", spark: "#1c1c1e" } as const;
