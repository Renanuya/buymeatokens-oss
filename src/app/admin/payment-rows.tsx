import type { ReactNode } from "react";
import Link from "next/link";
import type { AdminPayment, PaymentFilters } from "@/lib/admin-panel";
import { formatDate, formatUsd } from "@/lib/format";

export const METHOD: Record<AdminPayment["method"], string> = { stripe: "Stripe", paypal: "PayPal", usdc: "USDC" };
const STATE: Record<AdminPayment["state"], { label: string; color: string }> = {
  settled: { label: "Settled", color: "text-muted" },
  partially_refunded: { label: "Partially refunded", color: "text-iris-ink" },
  reversed: { label: "Reversed", color: "text-danger-text" },
  pending: { label: "Not finished", color: "text-muted" },
  expired: { label: "Expired", color: "text-muted" },
};

export function paymentsHref(filters: PaymentFilters, page = 1): string {
  const params = new URLSearchParams();
  if (filters.creator) params.set("creator", filters.creator);
  if (filters.state !== "confirmed") params.set("state", filters.state);
  if (filters.method) params.set("method", filters.method);
  if (filters.test) params.set("mode", "test");
  if (page > 1) params.set("page", String(page));
  return `/admin/payments${params.size ? `?${params}` : ""}`;
}

/** Payments as rows of a card. `showCreator` is off on a creator's own admin page; `action` is what a row can do. */
export function PaymentRows({ payments, showCreator = true, action }: {
  payments: AdminPayment[]; showCreator?: boolean; action?: (payment: AdminPayment) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-line">
      {payments.map((payment) => {
        const { state, sentCents, refundedCents } = payment;
        const unpaid = state === "pending" || state === "expired";
        return (
          <li key={payment.id} className="flex items-start justify-between gap-4 px-4 py-3.5 text-sm sm:px-5">
            <div className="min-w-0">
              <p className="wrap-anywhere">
                <span className="font-semibold">{payment.supporterName || "Someone"}</span>
                {showCreator && (
                  <span className="text-muted">
                    {" "}to{" "}
                    <Link href={`/admin/creators/${encodeURIComponent(payment.creatorId)}`} className="font-semibold text-accent-text hover:underline">{payment.creator}</Link>
                  </span>
                )}
              </p>
              {payment.message && <p className="mt-0.5 line-clamp-2 wrap-anywhere text-muted">{payment.message}</p>}
              <p className="mt-0.5 text-xs text-muted">
                {formatDate(payment.at)} · {METHOD[payment.method]}
                {state === "partially_refunded" && ` · ${formatUsd(refundedCents ?? 0)} of ${formatUsd(sentCents)} refunded`}
              </p>
              {action?.(payment)}
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold tabular-nums">
                {state === "reversed" || unpaid
                  ? <span className={`font-normal text-muted ${unpaid ? "" : "line-through"}`}>{formatUsd(sentCents)}</span>
                  : formatUsd(sentCents - (refundedCents ?? 0))}
              </p>
              <p className={`mt-0.5 text-xs ${STATE[state].color}`}>{STATE[state].label}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
