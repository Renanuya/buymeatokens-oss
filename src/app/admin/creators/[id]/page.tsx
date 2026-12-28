import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { getCurrentUser } from "@/lib/session";
import { PaymentTable, paymentsHref } from "../../payment-rows";
import { CreatorActions, CreatorFacts, CreatorHead, CreatorHistory, CreatorNumbers, loadCreator } from "../creator-detail";

export const metadata: Metadata = { title: "Admin · Creator", robots: { index: false } };
export const dynamic = "force-dynamic";

const PAYMENTS_SHOWN = 10;

export default async function CreatorAdminPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const data = await loadCreator((await params).id, PAYMENTS_SHOWN);
  if (!data) notFound();
  return (
    <main className="mx-auto max-w-7xl px-4 py-5 lg:px-8 lg:py-6">
      <TextLink look="quiet" href="/admin/creators" className="inline-flex items-center gap-2"><SolidGlyph name="arrow-left" className="size-3" />Creators</TextLink>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <CreatorHead data={data} heading="h1" />
        <CreatorActions data={data} />
      </div>
      <div className="mt-6 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 gap-5">
          <Card inset="standard"><CreatorNumbers data={data} /></Card>
          <Card as="section" inset="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
              <h2 className="font-display text-base font-semibold">Payments</h2>
              <TextLink look="quiet" href={paymentsHref(data.filters)}>See all, with unfinished ones</TextLink>
            </div>
            {data.recent.payments.length
              ? <PaymentTable payments={data.recent.payments} compact showCreator={false} />
              : <p className="border-t border-line px-4 py-6 text-sm text-muted sm:px-5">No confirmed payments yet.</p>}
          </Card>
        </div>
        <div className="grid min-w-0 gap-5">
          <Card as="section" inset="standard">
            <h2 className="mb-1 font-display text-base font-semibold">Account</h2>
            <CreatorFacts data={data} />
          </Card>
          <Card as="section" inset="standard">
            <h2 className="mb-3 font-display text-base font-semibold">Admin history</h2>
            <CreatorHistory actions={data.extras.actions} />
          </Card>
        </div>
      </div>
    </main>
  );
}
