import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { StateTag } from "@/components/ui/status";
import type { AdminPayment, PaymentFilters } from "@/lib/admin-panel";
import { formatDate, formatUsd, timeAgo } from "@/lib/format";

export const METHOD: Record<AdminPayment["method"], string> = { stripe: "Stripe", paypal: "PayPal", usdc: "USDC" };
const STATE = {
  settled: { label: "Settled", state: "good" },
  partially_refunded: { label: "Partly refunded", state: "accent" },
  reversed: { label: "Reversed", state: "danger" },
  pending: { label: "Not finished", state: "quiet" },
  expired: { label: "Expired", state: "quiet" },
} as const;

export function paymentsHref(filters: PaymentFilters, page = 1): string {
  const params = new URLSearchParams();
  if (filters.creator) params.set("creator", filters.creator);
  if (filters.state !== "confirmed") params.set("state", filters.state);
  if (filters.method) params.set("method", filters.method);
  if (filters.test) params.set("mode", "test");
  if (page > 1) params.set("page", String(page));
  return `/admin/payments${params.size ? `?${params}` : ""}`;
}

function When({ at }: { at: number }) {
  const iso = new Date(at).toISOString();
  return <time dateTime={iso} title={`${iso.slice(0, 16).replace("T", " ")} UTC`}>{timeAgo(at)}</time>;
}

/** What still counts of a payment. A reversed one is struck through, and an unfinished one is only an amount asked for. */
function Amount({ payment: { state, sentCents, refundedCents } }: { payment: AdminPayment }) {
  if (state === "reversed") return <s className="font-normal text-muted">{formatUsd(sentCents)}</s>;
  if (state === "pending" || state === "expired") return <span className="font-normal text-muted">{formatUsd(sentCents)}</span>;
  return formatUsd(sentCents - (refundedCents ?? 0));
}

const refundLine = ({ state, sentCents, refundedCents }: AdminPayment) =>
  state === "partially_refunded" ? `${formatUsd(refundedCents ?? 0)} of ${formatUsd(sentCents)} refunded` : null;

const FOCUS = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/**
 * Payments as a table, and as a list where a table doesn't fit. `compact` is for a card on another page; `showCreator`
 * is off on a creator's own admin page; `action` is what a row can do.
 */
export function PaymentTable({ payments, compact = false, showCreator = true, action }: {
  payments: AdminPayment[]; compact?: boolean; showCreator?: boolean; action?: (payment: AdminPayment) => ReactNode;
}) {
  const cell = compact ? "px-3 py-2.5 first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5" : "px-3 py-3 first:pl-4 last:pr-4 lg:first:pl-8 lg:last:pr-8";
  const creatorHref = (payment: AdminPayment) => `/admin/creators/${encodeURIComponent(payment.creatorId)}`;
  return (
    <>
      <table className="hidden w-full text-left text-sm md:table">
        <thead className={compact ? "sr-only" : "border-b border-line bg-paper text-muted"}>
          <tr>
            {showCreator && <th scope="col" className={`font-medium ${cell}`}>Creator</th>}
            <th scope="col" className={`font-medium ${cell}`}>Supporter</th>
            <th scope="col" className={`font-medium ${cell}`}>Method</th>
            <th scope="col" className={`font-medium ${cell}`}>Status</th>
            <th scope="col" className={`font-medium ${cell}`}>When</th>
            <th scope="col" className={`text-right font-medium ${cell}`}>Amount</th>
            {action && <th scope="col" className={cell}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className={`divide-y divide-line ${compact ? "border-t border-line" : ""}`}>
          {payments.map((payment) => (
            <tr key={payment.id} className="transition-colors hover:bg-tile">
              {showCreator && (
                <td className={cell}>
                  <Link href={creatorHref(payment)} className={`flex w-fit items-center gap-3 font-semibold hover:underline ${FOCUS}`}>
                    <Avatar name={payment.creatorName} url={payment.creatorAvatar} className="size-8 text-xs" />
                    <span className="wrap-anywhere">{payment.creatorName}</span>
                  </Link>
                </td>
              )}
              <td className={`${cell} ${compact ? "" : "max-w-md"}`}>
                <p className="wrap-anywhere">{payment.supporterName || <span className="text-muted">Someone</span>}</p>
                {!compact && payment.message && <p className="line-clamp-2 wrap-anywhere text-muted">{payment.message}</p>}
              </td>
              <td className={`text-muted ${cell}`}>{METHOD[payment.method]}</td>
              <td className={cell}>
                <StateTag state={STATE[payment.state].state} title={refundLine(payment) ?? undefined}>{STATE[payment.state].label}</StateTag>
                {!compact && refundLine(payment) && <p className="mt-1 text-xs text-muted">{refundLine(payment)}</p>}
              </td>
              <td className={`whitespace-nowrap text-muted ${cell}`}><When at={payment.at} /></td>
              <td className={`text-right font-semibold tabular-nums ${cell}`}><Amount payment={payment} /></td>
              {action && <td className={`text-right ${cell}`}>{action(payment)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-line border-t border-line text-sm md:hidden">
        {payments.map((payment) => (
          <li key={payment.id} className="flex items-start gap-3 px-4 py-3">
            {showCreator && <Avatar name={payment.creatorName} url={payment.creatorAvatar} className="size-9 text-xs" />}
            <div className="min-w-0 flex-1">
              {showCreator && <Link href={creatorHref(payment)} className={`font-semibold wrap-anywhere ${FOCUS}`}>{payment.creatorName}</Link>}
              <p className="wrap-anywhere text-muted">
                {showCreator ? "from " : ""}{payment.supporterName || "Someone"}, {showCreator ? <When at={payment.at} /> : formatDate(payment.at)}
              </p>
              {!compact && payment.message && <p className="mt-0.5 line-clamp-2 wrap-anywhere">{payment.message}</p>}
              {action && <div className="mt-1">{action(payment)}</div>}
            </div>
            <div className="grid shrink-0 justify-items-end gap-1">
              <p className="font-semibold tabular-nums"><Amount payment={payment} /></p>
              <StateTag state={STATE[payment.state].state}>{STATE[payment.state].label}</StateTag>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
