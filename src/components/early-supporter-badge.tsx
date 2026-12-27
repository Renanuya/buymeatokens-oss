import Link from "next/link";
import { SolidGlyph } from "./glyph";

export function EarlySupporterBadge({ grantedAt }: { grantedAt: number | null }) {
  if (grantedAt === null) return null;

  return (
    <Link
      href="/about#lifetime-free"
      title="Joined as a creator during early access. Lifetime free access."
      className="early-supporter-badge inline-flex items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 font-sans text-xs font-semibold tracking-normal"
    >
      <SolidGlyph name="award" className="size-4 shrink-0" />
      <span>Early supporter</span>
    </Link>
  );
}

/** For creators who helped build buymeatokens with commits to the open-source repo. */
export function ContributorBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span
      title="Helped build buymeatokens with code in the open-source repo."
      className="contributor-badge inline-flex cursor-default items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 font-sans text-xs font-semibold tracking-normal"
    >
      <SolidGlyph name="commit" className="size-4 shrink-0" />
      <span>Contributor</span>
    </span>
  );
}

/** Every badge a creator has earned, in one row. Early supporter first; later badges follow. */
export function CreatorBadges({ lifetimeFreeAt, contributor }: { lifetimeFreeAt: number | null; contributor: boolean }) {
  if (lifetimeFreeAt === null && !contributor) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Badges">
      <EarlySupporterBadge grantedAt={lifetimeFreeAt} />
      <ContributorBadge show={contributor} />
    </div>
  );
}
