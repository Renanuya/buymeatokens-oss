import Link from "next/link";
import { COIN_VIEW_BOX } from "@/lib/coin";
import { TokenCoin } from "./icons";

/** The logo: the homepage's token coin, in the site's theme. */
export function LogoMark({ className }: { className?: string }) {
  return <TokenCoin className={className} viewBox={COIN_VIEW_BOX} />;
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-2 font-display text-[17px] font-bold tracking-[-0.035em] text-ink">
      <LogoMark />
      <span>buymeatokens</span>
    </Link>
  );
}
