import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SolidGlyph } from "@/components/glyph";
import { productFaqs } from "@/lib/product-faq";
import { accessCopy } from "@/lib/access-copy";
import { DISCORD_URL } from "@/lib/config";
import { faqJsonLd, jsonLdScript } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "FAQs",
  description: "Answers about your creator page, direct payments, platform fees and early access.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const faqs = productFaqs(accessCopy());
  return <>
    <SiteHeader />
    <main className="wrap py-9 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(faqs)) }} />
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">FAQs</p>
        <h1 className="display mt-4 text-[clamp(2.5rem,6vw,4rem)]">The useful details.</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">Your page, payments and how it all works.</p>
        <div className="mt-7 overflow-hidden rounded-[18px] border border-line bg-white px-4 sm:mt-10 sm:px-6">
          {faqs.map((faq) => <details key={faq.q} name="product-faq" className="group border-b border-line last:border-b-0">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold leading-snug [&::-webkit-details-marker]:hidden">{faq.q}<SolidGlyph name="plus" className="size-4 shrink-0 text-muted transition-transform group-open:rotate-45" /></summary>
            <p className="pb-5 text-[15px] leading-relaxed text-muted">{faq.a}</p>
          </details>)}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link href="/about" className="inline-flex min-h-11 items-center gap-2 font-semibold">About &amp; transparency<SolidGlyph name="arrow-up-right" className="size-3" /></Link>
          <a href={DISCORD_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold">Ask on Discord<SolidGlyph name="arrow-up-right" className="size-3" /></a>
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
