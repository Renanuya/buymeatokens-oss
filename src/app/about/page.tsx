import type { Metadata } from "next";
import { ArrowUpRight } from "@/components/icons";
import { PageTitle } from "@/components/page-title";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { accessCopy } from "@/lib/access-copy";
import { SOURCE_URL } from "@/lib/config";
import { USDC_PAUSED_REASON } from "@/lib/usdc-status";

export const metadata: Metadata = {
  title: "About & transparency",
  description: "Who builds buymeatokens, where payments go, planned pricing and the lifetime free access commitment.",
  alternates: { canonical: "/about" },
};

export const revalidate = 300;

const payments = [
  { name: "Stripe", destination: "your Stripe account", detail: "Connect your own restricted API key with Checkout Sessions set to Write, Charges and Refunds set to Read, and all other permissions set to None. We use it to create checkouts and check payments and refunds, and you can revoke it in Stripe at any time." },
  { name: "PayPal", destination: "your PayPal account", detail: "Supporters send their contribution directly to your PayPal account. buymeatokens tracks confirmed support without holding the money." },
  { name: "USDC on Base", destination: null, detail: USDC_PAUSED_REASON },
];

export default function AboutPage() {
  const copy = accessCopy();
  return (
    <>
      <SiteHeader />
      <main className="wrap py-16 md:py-24">
        <div className="mx-auto max-w-4xl">
          <PageTitle eyebrow="About &amp; transparency · Updated December 24, 2026" title={<>Know what<br />you&apos;re joining.</>}>
            A small, independently built way to support developers. Here is how it works today, what is planned,
            and what we commit to early creators.
          </PageTitle>
          <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <TextLink look="inline" href="#payments">Payments</TextLink>
            <TextLink look="inline" href="#pricing">Pricing</TextLink>
            <TextLink look="inline" href="#lifetime-free">Lifetime free access</TextLink>
            <TextLink look="inline" href="#project">The project</TextLink>
          </nav>

          <section id="payments" className="mt-16 scroll-mt-8 border-t border-line pt-8 md:mt-24">
            <p className="eyebrow">01 / Payments</p>
            <Heading size="section" className="mt-3">Your support goes straight to you.</Heading>
            <p className="mt-5 max-w-2xl leading-relaxed text-prose">
              buymeatokens does not hold or manage your funds. There is no platform commission on any payment
              method. Standard payment provider or network fees may still apply.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {payments.map((payment) => (
                <Card key={payment.name} inset="standard">
                  <Heading as="h3" size="card">{payment.name}</Heading>
                  {payment.destination ? (
                    <p className="mt-2 text-sm font-semibold text-accent-text">Direct to {payment.destination}</p>
                  ) : (
                    <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Status state="off" />Inactive for now</p>
                  )}
                  <p className="mt-5 text-sm leading-relaxed text-muted">{payment.detail}</p>
                </Card>
              ))}
            </div>
            <p className="mt-6 max-w-2xl leading-relaxed text-prose">
              There is no platform-managed payout cycle or minimum withdrawal threshold. Any later settlement to your
              bank, country restrictions, processing times and provider fees depend on your payment provider.
            </p>
          </section>

          <section id="pricing" className="mt-16 scroll-mt-8 border-t border-line pt-8">
            <p className="eyebrow">02 / Pricing</p>
            <Heading size="section" className="mt-3">0% platform commission.</Heading>
            <p className="mt-5 max-w-2xl leading-relaxed text-prose">{copy.pricing} Earned lifetime free access is exempt.</p>
            <p className="mt-4 max-w-2xl leading-relaxed text-prose">
              The subscription is intended to cover infrastructure costs, save toward acquiring buymeatoken.com,
              and support better hosting if there is enough demand. These are plans, not completed purchases or
              guaranteed milestones.
            </p>
          </section>

          <section id="lifetime-free" className="mt-16 scroll-mt-8 rounded-panel bg-lilac p-6 sm:p-10">
            <p className="eyebrow">03 / Our commitment</p>
            <Heading size="section" className="mt-3">Early pages stay free.</Heading>
            <p className="mt-5 max-w-2xl leading-relaxed text-prose">
              The first {copy.first} creators to make a page receive lifetime free access. Everyone who already has it
              keeps it. The right belongs to the creator account and is recorded when its page name is successfully
              claimed; signing in, applying or receiving approval alone does not qualify. You do not need to receive a contribution to qualify.
            </p>
            <p className="mt-4 max-w-2xl leading-relaxed text-prose">
              Lifetime free access covers the platform subscription for all current and future creator features, premium
              ones such as your own look for your page included, for as long as buymeatokens
              operates, including after you receive more than $5 in support. Reaching {copy.first} creators or
              introducing subscriptions will not remove an earned benefit. Payment provider and network fees remain
              separate.
            </p>
            <p className="mt-4 max-w-2xl font-semibold leading-relaxed">
              {copy.open
                ? `Create your page while there are fewer than ${copy.first} early supporters to qualify.`
                : "Early access is closed. New pages no longer qualify; previously earned benefits remain in place."}
            </p>
          </section>

          <section id="project" className="mt-16 scroll-mt-8 border-t border-line pt-8">
            <p className="eyebrow">04 / The project</p>
            <Heading size="section" className="mt-3">Built independently by Renan.</Heading>
            <div className="mt-5 max-w-2xl space-y-4 leading-relaxed text-prose">
              <p>
                buymeatokens is an early project exploring whether developers need a simple way to receive support
                for the AI tools they build with. The full source code is open on{" "}
                <TextLink look="inline" href={SOURCE_URL}>GitHub</TextLink> under the AGPL-3.0, and
                feedback from creators helps shape what comes next.
              </p>
              <p>
                Renan has a registered business in Türkiye used primarily for freelance work, but that business is
                not currently associated with buymeatokens. At this stage, the project is operated independently.
              </p>
              <p>
                Using buymeatokens is governed by the{" "}
                <TextLink look="inline" href="/terms">Terms of Service</TextLink> and the{" "}
                <TextLink look="inline" href="/privacy">Privacy Policy</TextLink>. This page explains
                the current service and the free access commitment in plain words.
              </p>
            </div>
            <Heading as="h3" size="card" className="mt-8">If the service closes</Heading>
            <p className="mt-3 max-w-2xl leading-relaxed text-prose">
              Lifetime access lasts for the operating life of the platform; it does not guarantee that the service
              will operate forever. Because buymeatokens does not hold funds, money you have already received remains
              in your connected account or wallet, subject to your provider&apos;s own rules.
            </p>
            <TextLink look="arrow" href="/#faq" className="mt-8">More questions? Read the FAQs <ArrowUpRight /></TextLink>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
