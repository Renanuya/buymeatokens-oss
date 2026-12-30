import { COIN_DISCS, SPARK_PATH, type CoinPart } from "@/lib/coin";
import { SolidGlyph } from "./glyph";

type IconProps = { className?: string };

export function ArrowUpRight({ className = "size-3 shrink-0" }: IconProps) {
  return <SolidGlyph name="arrow-up-right" className={className} />;
}

export function MenuIcon({ className = "size-5" }: IconProps) {
  return <SolidGlyph name="menu" className={className} />;
}

export function GitHubIcon({ className = "size-4" }: IconProps) {
  return <SolidGlyph name="github" className={className} />;
}

/** The lilac "token" tile from the hero headline. Sized in em so it scales with the text. */
export function TokenTile({ className = "" }: IconProps) {
  return (
    <span aria-hidden className={`inline-grid place-items-center rounded-[0.16em] bg-lilac align-middle text-ink ${className}`}>
      <SolidGlyph name="token" className="size-[70%]" />
    </span>
  );
}

export function LinkIcon({ className = "size-4" }: IconProps) {
  return <SolidGlyph name="link" className={className} />;
}

/** The landing page's small round check: iris when on, an empty ring when off. */
export function CheckDot({ on, className = "size-4" }: { on: boolean; className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full transition ${on ? "bg-primary text-on-primary" : "border border-field-edge text-transparent"} ${className}`}
    >
      <SolidGlyph name="check" className="size-[62%]" />
    </span>
  );
}

/** The theme's colours for the coin; in the light theme they are COIN_COLORS. */
const COIN_FILL: Record<CoinPart, string> = { rim: "fill-coin-rim", ring: "fill-lilac", face: "fill-coin-face", spark: "fill-on-fuel" };

/**
 * One AI token: a lilac coin with an iris edge (white and graphite in the dark theme) and the AI spark on its face. It is square, so give it one size; in a
 * headline size it in em (`size-[0.86em]`) and it scales with the text. `viewBox` can cut away the room around it.
 */
export function TokenCoin({ className = "size-6", viewBox = "0 0 64 64" }: IconProps & { viewBox?: string }) {
  return (
    <svg viewBox={viewBox} aria-hidden className={`inline-block shrink-0 ${className}`}>
      {COIN_DISCS.map(({ part, ...disc }) => <circle key={part} {...disc} className={COIN_FILL[part]} />)}
      <path d={SPARK_PATH} className={COIN_FILL.spark} />
    </svg>
  );
}
