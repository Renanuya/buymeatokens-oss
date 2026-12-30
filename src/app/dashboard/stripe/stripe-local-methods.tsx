import { TextLink } from "@/components/ui/text-link";

/** The two Stripe settings behind local payment methods. We price in US dollars, so UPI and WeChat Pay need Adaptive Pricing. */
export function StripeLocalMethods() {
  return (
    <p className="text-note leading-relaxed text-muted">
      Optional: supporters in India can pay with UPI, and in China with Alipay or WeChat Pay. Turn these on in Stripe&apos;s{" "}
      <TextLink look="inline" href="https://dashboard.stripe.com/settings/payment_methods" target="_blank" rel="noreferrer">
        payment methods
      </TextLink>{" "}
      settings, along with{" "}
      <TextLink look="inline" href="https://dashboard.stripe.com/settings/adaptive-pricing" target="_blank" rel="noreferrer">
        Adaptive Pricing
      </TextLink>
      . Not every account can use them, and supporters who pay in their own currency pay Stripe a 2–4% conversion fee.
    </p>
  );
}
