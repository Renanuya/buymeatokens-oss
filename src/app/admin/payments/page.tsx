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
import { AdminPage } from "../admin-page";
import { Pager } from "../pager";
import { METHOD, PaymentRows, paymentsHref } from "../payment-rows";
import { RemoveText } from "./remove-text";

export const metadata: Metadata = { title: "Admin · Payments", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATE: Record<PaymentFilter, string> = {
  confirmed: "Confirmed", refunded: "Partially refunded", reversed: "Reversed", pending: "Not finished", expired: "Expired",
};

export default async function PaymentsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filters = paymentFilters(params);
  const { payments, total, cents, page, pages } = await listPayments(filters, Number(first(params.page) ?? 1));
  const here = paymentsHref(filters);
  const counts = filters.state !== "pending" && filters.state !== "expired" && filters.state !== "reversed";
  return (
    <AdminPage title="Payments" line="Support to every creator, straight to their own accounts. Refunds in Stripe aren't reported to us.">
      <section aria-label="Payments">
        <form key={here} action="/admin/payments" role="search" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
          <div className="sm:col-span-3 lg:col-span-1">
            <Input type="search" name="creator" defaultValue={filters.creator} maxLength={PAYMENT_QUERY_MAX} placeholder="Creator's page address or GitHub login" aria-label="Creator" />
          </div>
          <Select name="state" defaultValue={filters.state} aria-label="Status">
            {PAYMENT_FILTERS.map((state) => <option key={state} value={state}>{STATE[state]}</option>)}
          </Select>
          <Select name="method" defaultValue={filters.method} aria-label="Method">
            <option value="">Every method</option>
            {Object.entries(METHOD).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Select name="mode" defaultValue={filters.test ? "test" : ""} aria-label="Mode">
            <option value="">Real payments</option>
            <option value="test">Test payments</option>
          </Select>
          <div className="flex items-center gap-4 sm:col-span-3 lg:col-span-1">
            <Button type="submit" look="primary" size="md" className="flex-1">Search</Button>
            {here !== "/admin/payments" && <TextLink href="/admin/payments" look="arrow">Clear</TextLink>}
          </div>
        </form>
        <p className="mb-3 px-1 text-sm text-muted">
          {total.toLocaleString("en-US")} {total === 1 ? "payment" : "payments"}
          {counts && <> · <span className="font-semibold text-ink">{formatUsd(cents)}</span> after refunds</>}
        </p>
        <Card inset="none">
          {payments.length ? (
            <PaymentRows
              payments={payments}
              action={(p) => (p.supporterName || p.message) && <RemoveText paymentId={p.id} name={p.supporterName} creator={p.creator} />}
            />
          ) : (
            <p className="px-5 py-6 text-sm text-muted">No payments match.</p>
          )}
        </Card>
        <Pager label="Payment pages" page={page} pages={pages} href={(n) => paymentsHref(filters, n)} />
      </section>
    </AdminPage>
  );
}
