import { COIN_COLORS, COIN_DISCS, COIN_VIEW_BOX, SPARK_PATH } from "@/lib/coin";

/** The logo in its fixed colours, for link previews: they are drawn outside the site, so its theme isn't there. */
export function CoinMark({ size, viewBox = COIN_VIEW_BOX, style }: { size: number; viewBox?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox={viewBox} style={style}>
      {COIN_DISCS.map(({ part, ...disc }) => <circle key={part} {...disc} fill={COIN_COLORS[part]} />)}
      <path d={SPARK_PATH} fill={COIN_COLORS.spark} />
    </svg>
  );
}
