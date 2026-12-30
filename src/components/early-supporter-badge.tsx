import { Badge } from "./ui/badge";

export function EarlySupporterBadge({ grantedAt }: { grantedAt: number | null }) {
  if (grantedAt === null) return null;
  return <Badge tone="foil" icon="award" href="/about#lifetime-free" title="Joined as a creator during early access. Lifetime free access.">Early supporter</Badge>;
}

/** For creators who helped build buymeatokens with commits to the open-source repo. */
export function ContributorBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return <Badge tone="night" icon="commit" title="Helped build buymeatokens with code in the open-source repo.">Contributor</Badge>;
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
