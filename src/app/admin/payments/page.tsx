import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { PAYMENT_FILTERS, PAYMENT_QUERY_MAX, listPayments, paymentFilters, type PaymentFilter } from "@/lib/admin-panel";
import { first, formatUsd } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, ViewTabs } from "../admin-page";
import { Pager } from "../pager";
import { Nothing } from "../section-card";
import { METHOD, PaymentTable, paymentsHref } from "../payment-rows";
import { RemoveText } from "./remove-text";

export const metadata: Metadata = { title: "Admin · Payments", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATE: Record<PaymentFilter, string> = {
  confirmed: "Confirmed", refunded: "Partly refunded", reversed: "Reversed", pending: "Not finished", expired: "Expired",
};

export default async function PaymentsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filters = paymentFilters(params);
  const { payments, counts, cents, page, pages } = await listPayments(filters, Number(first(params.page) ?? 1));
  const searched = Boolean(filters.creator || filters.method || filters.test);
  return (
    <AdminPage
      title="Payments"
      line={filters.state === "confirmed" || filters.state === "refunded" ? <><span className="font-semibold text-ink">{formatUsd(cents)}</span> after refunds. Refunds in Stripe only show when the creator&apos;s key can read them.</> : "Support to every creator, straight to their own accounts."}
      actions={
        <form key={paymentsHref(filters)} action="/admin/payments" role="search" className="grid grid-cols-2 items-center gap-2 sm:flex">
          <div className="col-span-2 sm:w-60"><Input type="search" name="creator" defaultValue={filters.creator} maxLength={PAYMENT_QUERY_MAX} placeholder="Page address or login" aria-label="Creator" /></div>
          {/* The tabs on wider screens. The choice stays in the form there, out of sight. */}
          <Select name="state" className="col-span-2 sm:hidden" defaultValue={filters.state} aria-label="Status">
            {PAYMENT_FILTERS.map((state) => <option key={state} value={state}>{STATE[state]} ({counts[state].toLocaleString("en-US")})</option>)}
          </Select>
          <Select name="method" defaultValue={filters.method} aria-label="Method">
            <option value="">Every method</option>
            {Object.entries(METHOD).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Select name="mode" defaultValue={filters.test ? "test" : ""} aria-label="Mode">
            <option value="">Real</option>
            <option value="test">Test</option>
          </Select>
          <Button type="submit" look="secondary" size="md" className="max-sm:col-span-2">Filter</Button>
          {searched && <TextLink href={paymentsHref({ ...filters, creator: "", method: "", test: false })} look="quiet">Clear</TextLink>}
        </form>
      }
    >
      <ViewTabs label="Status" className="max-sm:hidden" items={PAYMENT_FILTERS.map((state) => ({ href: paymentsHref({ ...filters, state }), label: STATE[state], count: counts[state], current: state === filters.state }))} />
      <Card inset="none" className="overflow-hidden">
      {payments.length ? (
        <PaymentTable payments={payments} action={(p) => (p.supporterName || p.message) && <RemoveText paymentId={p.id} name={p.supporterName} creator={p.creatorName} />} />
      ) : (
        <Nothing>No payments match.</Nothing>
      )}
      <Pager label="Payment pages" page={page} pages={pages} href={(n) => paymentsHref(filters, n)} />
      </Card>
    </AdminPage>
  );
}
