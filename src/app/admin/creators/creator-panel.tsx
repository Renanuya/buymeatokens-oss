import { SolidGlyph } from "@/components/glyph";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { TextLink } from "@/components/ui/text-link";
import { formatUsd, timeAgo } from "@/lib/format";
import { RowStatus } from "../row-status";
import { CreatorActions, CreatorFacts, CreatorHead, CreatorNumbers, type CreatorData } from "./creator-detail";

/** One creator beside the list, on wide screens. `closeHref` is the list without it. */
export function CreatorPanel({ data, closeHref }: { data: CreatorData; closeHref: string }) {
  const { recent, name, user } = data;
  return (
    <Card as="aside" inset="none" aria-label={name} className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-hidden xl:col-span-4 xl:flex">
      <div className="scroll-shadow card-inset min-w-0 flex-1 overflow-y-auto">
      <CreatorHead data={data} heading="h2">
        <IconButton label="Close" href={closeHref} scroll={false} className="-mr-1.5 -mt-1.5"><SolidGlyph name="x" /></IconButton>
      </CreatorHead>
      <div className="my-5"><CreatorActions data={data} /></div>
      <CreatorNumbers data={data} />
      <div className="mt-5 flex items-center justify-between gap-4">
        <h3 className="text-sm font-semibold">Latest payments</h3>
        <TextLink look="quiet" href={`/admin/creators/${encodeURIComponent(user.id)}`}>Everything about {name.length > 16 ? "them" : name}</TextLink>
      </div>
      {recent.payments.length ? (
        <ul className="mt-1 divide-y divide-line text-sm">
          {recent.payments.map((payment) => (
            <li key={payment.id} className="flex items-baseline gap-3 py-2.5">
              <span className="min-w-0 flex-1 truncate">{payment.supporterName || "Someone"}</span>
              {payment.state === "reversed" ? <RowStatus state="off">Reversed</RowStatus> : <span className="text-muted">{timeAgo(payment.at)}</span>}
              <span className={`tabular-nums ${payment.state === "reversed" ? "text-muted line-through" : "font-semibold"}`}>
                {formatUsd(payment.state === "reversed" ? payment.sentCents : payment.sentCents - (payment.refundedCents ?? 0))}
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-muted">No confirmed payments yet.</p>}
      <h3 className="mt-5 text-sm font-semibold">Account</h3>
      <CreatorFacts data={data} />
      </div>
    </Card>
  );
}
