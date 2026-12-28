import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Card, CardHead } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { getCurrentUser } from "@/lib/session";
import { Nothing, SectionCard } from "../../section-card";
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
    <main className="wrap py-8 md:py-10">
      <TextLink look="quiet" href="/admin/creators" className="inline-flex items-center gap-2"><SolidGlyph name="arrow-left" className="size-3" />Creators</TextLink>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <CreatorHead data={data} heading="h1" />
        <CreatorActions data={data} />
      </div>
      <div className="mt-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="grid min-w-0 gap-4 lg:col-span-7">
          <Card inset="standard"><CreatorNumbers data={data} /></Card>
          <SectionCard title="Payments" more={<TextLink look="quiet" href={paymentsHref(data.filters)}>See all</TextLink>}>
            {data.recent.payments.length
              ? <PaymentTable payments={data.recent.payments} compact showCreator={false} />
              : <Nothing>No confirmed payments yet.</Nothing>}
          </SectionCard>
        </div>
        <div className="grid min-w-0 gap-4 lg:col-span-5">
          <Card as="section" inset="standard">
            <CardHead title="Account" />
            <div className="mt-3"><CreatorFacts data={data} /></div>
          </Card>
          <Card as="section" inset="standard">
            <CardHead title="Admin history" />
            <div className="mt-4"><CreatorHistory actions={data.extras.actions} /></div>
          </Card>
        </div>
      </div>
    </main>
  );
}
