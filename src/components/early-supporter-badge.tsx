import { EARLY_SUPPORTERS } from "@/lib/config";
import { Badge } from "./ui/badge";

export function EarlySupporterBadge({ grantedAt }: { grantedAt: number | null }) {
  if (grantedAt === null) return null;
  return <Badge tone="foil" icon="award" href="/about#lifetime-free" title={`One of the first ${EARLY_SUPPORTERS.toLocaleString("en-US")} creators. Lifetime free access.`}>Early supporter</Badge>;
}

/** For creators who helped build buymeatokens with commits to the open-source repo. */
export function ContributorBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return <Badge tone="night" icon="commit" title="Helped build buymeatokens with code in the open-source repo.">Contributor</Badge>;
}

/** For creators with at least one published article (src/lib/articles.ts). */
export function WriterBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return <Badge tone="lilac" icon="pencil" title="Shares what they learned in articles on buymeatokens.">Writer</Badge>;
}

/** Every badge a creator has earned, in one row. Early supporter first; later badges follow. */
export function CreatorBadges({ lifetimeFreeAt, contributor, writer }: { lifetimeFreeAt: number | null; contributor: boolean; writer: boolean }) {
  if (lifetimeFreeAt === null && !contributor && !writer) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Badges">
      <EarlySupporterBadge grantedAt={lifetimeFreeAt} />
      <ContributorBadge show={contributor} />
      <WriterBadge show={writer} />
    </div>
  );
}
