import type { Metadata } from "next";
import { PostCard } from "@/components/blog-parts";
import { CommunityCard } from "@/components/community-card";
import { DemoSupportCard } from "@/components/demo-support-card";
import { Preloader } from "@/components/preloader";
import { Reveal, RevealLines } from "@/components/reveal";
import { SolidGlyph } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { HERO_SLOGAN, HERO_TITLE_SIZE, HomeHero } from "@/components/home-hero";
import { VisitorLanguage } from "@/components/visitor-language";
import { NightLabel, NightRing } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { listRecentCreators } from "@/lib/recent-creators";
import { accessCopy } from "@/lib/access-copy";
import { renderBadge } from "@/lib/badge";
import { categoryOf, getBundledPublishedPosts } from "@/lib/blog";
import { getPublishedPosts } from "@/lib/blog-store";
import { DISCORD_URL, IDEAS_URL } from "@/lib/config";
import { homeFaqs } from "@/lib/i18n/home-faq";
import { DEFAULT_LANGUAGE, homePath, LANGUAGES, type Language } from "@/lib/i18n/languages";
import { pageT } from "@/lib/i18n/server";
import { fill, fillRich } from "@/lib/i18n/text";
import { DEMO_BADGE_START, demoBadge } from "@/lib/demo-badge";
import { faqJsonLd, homepageJsonLd, jsonLdScript, organizationJsonLd, softwareJsonLd, websiteJsonLd } from "@/lib/seo";

/** Every homepage names all of them, itself included, so search engines show each person the one in their language. */
const ADDRESSES = {
  ...Object.fromEntries((Object.keys(LANGUAGES) as Language[]).map((language) => [language, homePath(language)])),
  "x-default": homePath(DEFAULT_LANGUAGE),
};

export function homeMetadata(language: Language): Metadata {
  const alternates = { canonical: homePath(language), languages: ADDRESSES };
  if (language === DEFAULT_LANGUAGE) return { alternates };
  const t = pageT(language);
  const title = `buymeatokens: ${t(HERO_SLOGAN)}`;
  return {
    title: { absolute: `Buy Me a Tokens (buymeatokens) · ${t("Support developers")}` },
    description: t("An open-source support platform for developers and makers. Fund AI tools via Stripe or PayPal with 0% platform commission."),
    alternates,
    openGraph: {
      type: "website",
      siteName: "buymeatokens",
      title,
      description: t("Your users buy you AI tokens. Money goes straight to you, 0% platform fee."),
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `buymeatokens: ${HERO_SLOGAN}` }], // in English
    },
  };
}

// Guides linked from the homepage: the pillar posts for each audience.
const GUIDE_SLUGS = ["reduce-claude-code-token-usage", "reduce-llm-api-costs", "what-1-million-tokens-buys"];

/** The homepage in one language. Each has its own address (see homePath), so all of them stay prerendered. */
export async function HomePage({ language }: { language: Language }) {
  const t = pageT(language);
  const faqs = homeFaqs(language, accessCopy(t));
  const [creators, posts] = await Promise.all([
    listRecentCreators().catch(() => []),
    process.env.NEXT_PHASE === "phase-production-build" ? getBundledPublishedPosts() : getPublishedPosts().catch(() => []),
  ]);
  const guides = GUIDE_SLUGS.flatMap((slug) => posts.filter((post) => post.slug === slug));
  // The page's own entry describes "/", in English.
  const jsonLd = [organizationJsonLd(), websiteJsonLd(), ...(language === DEFAULT_LANGUAGE ? [homepageJsonLd()] : []), softwareJsonLd(), faqJsonLd(faqs.map(({ q, a, links }) => ({ q, a: fill(a, links ?? {}) })))];
  return (
    <VisitorLanguage language={language}>
      <Preloader sizeClass={HERO_TITLE_SIZE} />
      <SiteHeader />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
        <HomeHero creators={creators} />

        <section className="wrap flex min-h-svh flex-col justify-center py-12 md:py-16">
          <div className="mb-8 md:mb-12">
            <RevealLines className="display text-heading" lines={[t("See it in action.")]} />
          </div>
          <div className="relative overflow-clip rounded-panel bg-night px-[clamp(1rem,calc(1rem+(100vw-360px)/3),1.5rem)] py-12 sm:px-12 md:px-20 md:py-16">
            {/* on-night sits on the rings and the text, not on the panel: the demo card beside them follows the page's theme. */}
            <div className="on-night">
              <NightRing className="-bottom-72 -left-52 size-140" />
              <NightRing className="-bottom-96 -left-24 size-140" />
            </div>
            <div className="relative grid grid-cols-1 gap-14 lg:grid-cols-2 lg:items-stretch lg:gap-16">
              <div className="on-night flex flex-col justify-between gap-12">
                <div>
                  <NightLabel>{t("The support experience")}</NightLabel>
                  <RevealLines
                    className="display mt-8 text-display"
                    lines={[
                      t("Good work"),
                      t("deserves"),
                      <span key="fuel" className="text-fuel dark-theme:text-muted">
                        {t("fuel.")}
                      </span>,
                    ]}
                  />
                </div>
                <Reveal delay={300}>
                  <p className="max-w-md text-lead leading-relaxed text-prose">
                    {t("Meet the simplest way to thank the developers who make your tools possible.")}{" "}
                    <span className="font-semibold text-ink">{t("Every payment goes straight to them.")}</span>
                  </p>
                </Reveal>
              </div>
              <div className="relative flex items-center md:justify-center">
                <DemoSupportCard badge={renderBadge(...demoBadge(DEMO_BADGE_START))} />
              </div>
            </div>
          </div>
        </section>

        {/* Questions: the title with where to ask beside it, then the questions in two columns. One answer is open at a
            time (details sharing a name close each other). On tablets some questions take two lines, so all of them get that
            height and the columns still end together. The space above is fixed, at half of what the closed list leaves on the screen, so it sits in
            the middle and an answer only pushes down what is below it. */}
        <section id="faq" className="wrap min-h-svh scroll-mt-0 pb-16 pt-[max(4rem,calc(50svh-20.25rem))] md:pb-24 md:pt-[max(6rem,calc(50svh-17.75rem))] lg:pt-[max(6rem,calc(50svh-15.25rem))]">
          <div>
            <RevealLines className="display text-4xl md:text-heading" lines={[t("Questions & answers")]} />
            <Reveal delay={150}>
              <p className="mt-4 max-w-md text-lead leading-relaxed text-prose md:text-base">
                {t("Everything you need to know before putting your link out into the world.")}
              </p>
            </Reveal>
          </div>
          <Reveal delay={150} className="mt-8 grid grid-cols-1 gap-x-12 md:mt-14 md:grid-cols-2 md:items-start">
            {[faqs.slice(0, faqs.length / 2), faqs.slice(faqs.length / 2)].map((column, c) => (
              <div key={c} className={c === 0 ? "border-line md:border-b" : "border-b border-line"}>
                {column.map((faq) => (
                  <details key={faq.q} name="home-faq" className="faq-item group border-t border-line">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-3.5 text-lead font-semibold leading-snug text-ink transition-colors hover:text-link-hover focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:py-4.5 md:text-base md:leading-snug md:max-lg:min-h-20 [&::-webkit-details-marker]:hidden">
                      {faq.q}
                      <SolidGlyph name="plus" className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-45 group-open:text-ink" />
                    </summary>
                    <p className="pb-5 text-lead leading-relaxed text-prose">{fillRich(faq.a, {
                      about: (
                        <TextLink look="inline" href="/about">
                          {faq.links?.about}
                        </TextLink>
                      ),
                      discord: (
                        <TextLink look="inline" href={DISCORD_URL} target="_blank" rel="noreferrer">
                          {faq.links?.discord}
                        </TextLink>
                      ),
                    })}</p>
                  </details>
                ))}
              </div>
            ))}
          </Reveal>
        </section>

        {/* The blog and the community card, on the page's own background like the questions above. */}
        <div className="min-h-[calc(100svh+4rem)] pb-16 pt-16 md:min-h-[calc(100svh+6rem)] md:pt-24">
        {guides.length > 0 && (
          <section id="guides" className="wrap scroll-mt-6">
            <RevealLines className="display text-heading" lines={[t("Fewer tokens."), t("Same work.")]} />
            {/* Three columns from md; on phones the posts are a swipe row, so the section still fits one screen. */}
            <ul className="-mx-6 mt-8 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:-mx-10 sm:scroll-px-10 sm:px-10 md:mx-0 md:mt-10 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
              {guides.map((post, index) => (
                <li key={post.slug} lang={DEFAULT_LANGUAGE} className="w-[84%] min-w-0 shrink-0 snap-start sm:w-[60%] md:w-auto">
                  <Reveal delay={index * 120} className="h-full">
                    <PostCard href={`/blog/${post.slug}`} eyebrow={categoryOf(post).name} title={post.title} description={post.description}>{post.readingMinutes} min read</PostCard>
                  </Reveal>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <TextLink look="arrow" href="/blog">
                {t("All guides")} <ArrowUpRight />
              </TextLink>
            </div>
          </section>
        )}

        <section id="community" className="wrap mt-8 scroll-mt-6">
          <Reveal>
            <CommunityCard
              eyebrow={t("Community")}
              title={t("Meet the builders on Discord.")}
              text={t("Give feedback, show what you're building, and meet other open source developers and the people who support them.")}
              links={[
                { href: DISCORD_URL, label: t("Join the Discord") },
                { href: IDEAS_URL, label: t("Vote on ideas") },
              ]}
            />
          </Reveal>
        </section>
        </div>
      </main>
      <SiteFooter languages />
    </VisitorLanguage>
  );
}
