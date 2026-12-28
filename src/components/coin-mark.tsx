import { COIN_COLORS, COIN_VIEW_BOX, SPARK_PATH } from "@/lib/coin";

/** The logo in its fixed colours, for link previews: they are drawn outside the site, so its theme isn't there. */
export function CoinMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox={COIN_VIEW_BOX}>
      <circle cx="32" cy="35" r="26" fill={COIN_COLORS.rim} />
      <circle cx="32" cy="30.5" r="26" fill={COIN_COLORS.ring} />
      <circle cx="32" cy="30.5" r="20.5" fill={COIN_COLORS.face} />
      <path d={SPARK_PATH} fill={COIN_COLORS.spark} />
    </svg>
  );
}
