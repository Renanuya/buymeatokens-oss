import Link from "next/link";
import { SolidGlyph } from "@/components/glyph";
import { TextLink } from "@/components/ui/text-link";
import { formatUsd, timeAgo } from "@/lib/format";
import { CreatorActions, CreatorFacts, CreatorHead, CreatorNumbers, type CreatorData } from "./creator-detail";

/** One creator beside the list, on wide screens. `closeHref` is the list without it. */
export function CreatorPanel({ data, closeHref }: { data: CreatorData; closeHref: string }) {
  const { recent, name, user } = data;
  return (
    <aside aria-label={name} className="card card-inset sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto xl:col-span-4 xl:block">
      <CreatorHead data={data} heading="h2">
        <Link href={closeHref} scroll={false} aria-label="Close" className="-mr-1.5 -mt-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-tile hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <SolidGlyph name="x" className="size-4" />
        </Link>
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
              <span className="text-muted">{payment.state === "reversed" ? "Reversed" : timeAgo(payment.at)}</span>
              <span className={`tabular-nums ${payment.state === "reversed" ? "text-muted line-through" : "font-semibold"}`}>
                {formatUsd(payment.state === "reversed" ? payment.sentCents : payment.sentCents - (payment.refundedCents ?? 0))}
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-muted">No confirmed payments yet.</p>}
      <h3 className="mt-5 text-sm font-semibold">Account</h3>
      <CreatorFacts data={data} />
    </aside>
  );
}
