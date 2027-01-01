import Link from "next/link";
import { useT } from "#language";
import { COIN_VIEW_BOX } from "@/lib/coin";
import { homePath } from "@/lib/i18n/languages";
import { TokenCoin } from "./icons";

/** The logo: the homepage's token coin, in the site's theme. */
export function LogoMark({ className }: { className?: string }) {
  return <TokenCoin className={className} viewBox={COIN_VIEW_BOX} />;
}

export function Logo({ href }: { href?: string }) {
  const home = homePath(useT().language);
  return (
    <Link href={href ?? home} className="inline-flex shrink-0 items-center gap-2 font-display text-[17px] font-bold tracking-heading text-ink">
      <LogoMark />
      <span>buymeatokens</span>
    </Link>
  );
}
