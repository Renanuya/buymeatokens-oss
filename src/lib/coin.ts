// The logo: the token coin from the homepage headline, as plain shapes. Link previews and the site icon
// can't read the site's theme, so they use these fixed colours; on the site itself, see LogoMark.

export const SPARK_PATH =
  "M32 17.5C32.8 24.7 37.8 29.7 45 30.5C37.8 31.3 32.8 36.3 32 43.5C31.2 36.3 26.2 31.3 19 30.5C26.2 29.7 31.2 24.7 32 17.5Z";

/** A square cut close around the coin, which is drawn on a 64×64 grid with room to spare. */
export const COIN_VIEW_BOX = "3.75 4.5 56.5 56.5";

export const COIN_COLORS = { rim: "#5b6cf2", ring: "#cdd2fb", face: "#dfe3fd", spark: "#1c1c1e" } as const;

/** The flat coin, for READMEs: one disc with an iris border (64 wide in all) and the spark, larger than on the 3D coin. */
export const FLAT_SPARK_TRANSFORM = "translate(32 32) scale(1.45) translate(-32 -30.5)";
