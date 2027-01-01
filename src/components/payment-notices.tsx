import { DEFAULT_LOCALE, legalCopy } from "@/lib/legal/copy";
import { Message } from "./form-message";
import { Notice } from "./ui/notice";
import { TextLink } from "./ui/text-link";

// The notices on payment screens. The words live in src/lib/legal/copy.ts; these only place them.
// No hooks, so they render on the server and inside client components alike.

/** Above the payment-method forms (Payments page and the setup step), with the Taxes FAQ link. */
export function CreatorPaymentNotice({ className = "" }: { className?: string }) {
  const copy = legalCopy();
  return (
    <Notice className={className}>
      <p className="text-muted">
        {copy.creatorPaymentNotice}{" "}
        <TextLink look="inline" href="/faq/taxes" className="whitespace-nowrap">
          {copy.taxesFaqLink}
        </TextLink>
      </p>
    </Notice>
  );
}

/** Next to the pay button on a creator's page. */
export function SupporterPaymentNotice({ className = "" }: { className?: string }) {
  return (
    <p lang={DEFAULT_LOCALE} className={`text-balance text-center text-xs leading-relaxed text-muted ${className}`}>
      {legalCopy().supporterPaymentNotice}
    </p>
  );
}

/** Next to a USDC address: Base only. */
export function UsdcNetworkWarning({ className = "" }: { className?: string }) {
  return (
    <Message tone="warning" className={className}>
      <p role="note">{legalCopy().usdcNetworkWarning}</p>
    </Message>
  );
}
