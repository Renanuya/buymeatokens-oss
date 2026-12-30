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

/** The space around every link preview, so the logo and the last line are in the same place on each. */
export const PREVIEW_PADDING = "60px 72px";

/** The logo at the top of every link preview: the site's <Logo> (24px coin, 17px text, 8px apart) at twice the size. */
export function PreviewLogo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <CoinMark size={48} />
      <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.035em" }}>buymeatokens</div>
    </div>
  );
}
