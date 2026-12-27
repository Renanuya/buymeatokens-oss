import { SolidGlyph } from "./glyph";

type IconProps = { className?: string };

export function ArrowUpRight({ className = "size-3.5" }: IconProps) {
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
      className={`grid shrink-0 place-items-center rounded-full transition ${on ? "bg-iris text-white" : "border border-line text-transparent"} ${className}`}
    >
      <SolidGlyph name="check" className="size-[62%]" />
    </span>
  );
}

/**
 * One AI token: a lilac coin with an iris edge (white and graphite in the dark theme) and the AI spark on its face. It is square, so give it one size; in a
 * headline size it in em (`size-[0.86em]`) and it scales with the text.
 */
export function TokenCoin({ className = "size-6" }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <circle cx="32" cy="35" r="26" className="fill-coin-rim" />
      <circle cx="32" cy="30.5" r="26" className="fill-lilac" />
      <circle cx="32" cy="30.5" r="20.5" className="fill-coin-face" />
      <path
        d="M32 17.5C32.8 24.7 37.8 29.7 45 30.5C37.8 31.3 32.8 36.3 32 43.5C31.2 36.3 26.2 31.3 19 30.5C26.2 29.7 31.2 24.7 32 17.5Z"
        className="fill-on-fuel"
      />
    </svg>
  );
}
