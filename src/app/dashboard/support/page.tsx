import type { Metadata } from "next";
import { SupportItem } from "@/components/creator-profile";
import { EmptyState } from "@/components/empty-state";
import { CompactTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { listRecentPaid } from "@/lib/donations";
import { first } from "@/lib/format";
import { requireCreator } from "@/lib/session";

export const metadata: Metadata = { title: "Support" };

const STEP = 10;
const MOST = 200;

/** Every support, newest first, where the creator likes and replies. The Overview shows the latest few. */
export default async function SupportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCreator();
  const asked = Number(first((await searchParams).show));
  const shown = Number.isInteger(asked) ? Math.min(Math.max(asked, STEP), MOST) : STEP;
  const rows = await listRecentPaid(user.id, null, shown + 1);
  const creator = { name: user.displayName || user.username!, avatarUrl: user.avatarUrl };
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <CompactTitle title="Support">Like and reply here. Both show on your page.</CompactTitle>
        <TextLink look="quiet" href={`/${user.username}#supporters`}>See on your page</TextLink>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No support yet" hint="Share your page or add the badge to your README to get the first tokens rolling in.">
          <Button look="primary" size="md" href="/dashboard#readme-badge">Get your badge</Button>
        </EmptyState>
      ) : (
        <Card inset="standard" className="mt-6">
          <ul className="-my-3.5 divide-y divide-line">
            {rows.slice(0, shown).map((d) => (
              <SupportItem
                key={d.id}
                id={d.id}
                name={d.supporterName}
                units={d.units}
                message={d.message}
                at={d.paidAt ?? d.createdAt}
                amountCents={d.amountCents}
                refundedCents={d.refundedCents}
                test={d.stripeMode === "test"}
                compact
                thread={{ donationId: d.id, reply: d.reply, repliedAt: d.repliedAt, liked: d.likedAt !== null, creator, owner: true }}
              />
            ))}
          </ul>
        </Card>
      )}
      {rows.length > shown && shown < MOST && (
        <Button look="secondary" size="sm" href={`/dashboard/support?show=${shown + STEP}`} scroll={false} className="mt-4 w-full">Show more</Button>
      )}
    </div>
  );
}
