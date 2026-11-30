import { accessCopy } from "./access-copy";

export const productFaqs = (copy: ReturnType<typeof accessCopy>) => [
  {
    q: "What is Buy Me a Tokens?",
    a: "Buy Me a Tokens (buymeatokens) is an open-source alternative to Buy Me a Coffee and Ko-fi for developers and makers. Supporters contribute money toward your AI tools, with 0% platform commission. Payments go directly to your own Stripe, PayPal or USDC wallet; provider and network fees may apply.",
  },
  {
    q: "Can I start right away?",
    a: `Continue with GitHub, pick a page name and add PayPal, USDC or Stripe. ${copy.offer} Signing in or receiving application approval alone does not earn lifetime free access.`,
  },
  {
    q: "What exactly do supporters send?",
    a: "A thank-you measured in AI tokens. Supporters choose a bundle or a custom amount and contribute through the creator's available payment methods. The creator receives money to spend on their tools; buymeatokens does not issue AI provider credits.",
  },
  {
    q: "Where do the payments go?",
    a: "Straight to the creator: PayPal to their PayPal account, card payments to their Stripe account, and USDC on Base to their wallet. buymeatokens does not hold funds. Stripe uses a restricted key with Checkout Sessions: Write and every other permission set to None, for creating and checking checkout sessions. You can revoke it at any time.",
  },
  {
    q: "How much does buymeatokens take?",
    a: `0% platform commission on every payment. ${copy.pricing} Earned lifetime free access remains exempt. Payment provider and network fees may still apply.`,
  },
  {
    q: "Who can support me?",
    a: "Supporters can use the payment methods you enable: PayPal, cards through Stripe, or USDC on Base. Availability, country restrictions and settlement schedules depend on the provider, wallet and network. USDC offers an alternative where Stripe or PayPal is unavailable; availability is not guaranteed everywhere.",
  },
  {
    q: "Is there a payout schedule or minimum withdrawal?",
    a: "No platform-managed payout schedule or minimum withdrawal applies because buymeatokens does not hold your funds. Payments go directly to your connected account or wallet. Bank settlement timing and processing fees depend on your payment provider.",
  },
  {
    q: "What does lifetime free access cover?",
    a: "Pages created during the testing period receive an account benefit covering all current and future creator features, with no platform subscription for as long as buymeatokens operates. Existing creator pages receive the same benefit. Provider and network fees are separate. If the platform closes, money you have already received remains in your own account or wallet.",
  },
  {
    q: "Who is behind buymeatokens? Is it open source?",
    a: "Renan is building buymeatokens independently to learn what developers need. Yes, it's open source: the full code is on GitHub under the AGPL-3.0, and anyone can read it, run it, suggest ideas and contribute. The About & transparency page documents the current service and the free access commitment.",
  },
  {
    q: "Can I put it in my README?",
    a: "Yes. Every page comes with a badge that shows a live count of the AI tokens your supporters have sent you. Paste one line of Markdown and you're done.",
  },
];
