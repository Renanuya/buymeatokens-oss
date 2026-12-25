import type { Metadata } from "next";
import { Message } from "@/components/form-message";
import { TextLink } from "@/components/ui/text-link";
import { first } from "@/lib/format";
import { legalCopy } from "@/lib/legal/copy";
import { storedStripeKeyLast4 } from "@/lib/payment-secrets";
import { requireCreator } from "@/lib/session";
import { USDC_PAUSED } from "@/lib/usdc-status";
import { PaymentMethods, type StripeState } from "./payment-methods";
import { StripeGuide } from "./stripe-guide";

export const metadata: Metadata = { title: "Payments" };

/** The one line under the title: what supporters can use right now, or what's missing. */
function summary(methods: string[], stripe: StripeState): string {
  if (methods.length) return `Supporters can pay you with ${new Intl.ListFormat("en", { type: "disjunction" }).format(methods)}.`;
  if (stripe?.mode === "test") return "Stripe only takes test cards for now. Add a live key to get paid.";
  if (stripe) return "Supporters can't pay you right now. Stripe needs a new key.";
  return "Supporters can't pay you yet. Set up PayPal or Stripe to start.";
}

export default async function StripePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireCreator();
  const welcome = first((await searchParams).welcome) === "1";
  const last4 = storedStripeKeyLast4(user.stripeKeyEnc);
  const stripe: StripeState = user.stripeKeyEnc ? { mode: (last4 && user.stripeMode) || "unreadable", last4 } : null;
  const methods = [
    user.paypalEmail && "PayPal",
    stripe?.mode === "live" && "Stripe",
    !USDC_PAUSED && user.usdcAddress && "USDC",
  ].filter((method): method is string => Boolean(method));
  const copy = legalCopy();

  return (
    <div className="mx-auto max-w-2xl">
      {welcome && (
        <Message tone="success" className="mb-6">
          Your page is live at /{user.username}. One last step: choose how supporters pay you.
        </Message>
      )}

      <h1 className="font-display text-title font-semibold leading-tight tracking-heading">Payments</h1>
      <p className="mt-1 text-lead text-muted">{summary(methods, stripe)}</p>

      <div className="mt-6">
        <PaymentMethods
          paypalEmail={user.paypalEmail || null}
          stripe={stripe}
          usdcAddress={user.usdcAddress || null}
          stripeGuide={<StripeGuide />}
        />
      </div>

      <div className="mt-5 space-y-1.5 text-pretty text-note leading-relaxed text-muted">
        <p>
          We take 0% commission and never hold your money. Payment provider{USDC_PAUSED ? "" : " and network"} fees may
          apply.
        </p>
        <p>
          {copy.creatorPaymentNotice}{" "}
          <TextLink look="inline" href="/faq/taxes" className="whitespace-nowrap">
            {copy.taxesFaqLink}
          </TextLink>
        </p>
      </div>
    </div>
  );
}
