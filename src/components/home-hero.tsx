import { Fragment, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useT } from "#language";
import { bundleTile } from "./support-controls";
import { CopyIconButton } from "@/components/ui/copy-button";
import { IconTile } from "@/components/ui/icon-tile";
import { HeroDepth } from "./hero-depth";
import { FlippableToken } from "./flippable-token";
import tokenStyles from "./flippable-token.module.css";
import { LinkIcon, TokenCoin } from "./icons";
import { Reveal, RevealLines } from "./reveal";
import { HeroCta, type CreatorChip } from "./start-cta";
import { SUPPORT_BUNDLES } from "@/lib/pricing";

/**
 * A small piece of the product floating in a corner of the hero. Most are decorative; the page link is interactive.
 */
function Piece({
  className,
  depth,
  rotate,
  delay,
  children,
  decorative = true,
}: {
  className: string;
  depth: number;
  rotate: number;
  delay: number;
  children: ReactNode;
  decorative?: boolean;
}) {
  const style = { "--depth": depth, "--r": `${rotate}deg`, "--sd": `${delay}ms` } as CSSProperties;
  return (
    <div aria-hidden={decorative || undefined} className={`hero-piece ${className}`} style={style}>
      <div className="hero-piece-card rounded-panel bg-raised p-4 text-left shadow-menu ring-1 ring-raised-edge">
        {children}
      </div>
    </div>
  );
}

/** The headline as one sentence; the coin button between its halves is not part of the heading's name. */
export const HERO_SLOGAN = "You ship the code. They cover the AI tokens.";

/** The headline's size, a step smaller where it would take a fifth line. The loading screen's coin uses it too, so it lands on the headline at the right size. */
export const HERO_TITLE_SIZE = "text-4xl xs:text-display";

const PHONE_BREAK = <br className="sm:hidden" />;

const LABEL = "text-sm font-medium leading-none text-muted";
const VALUE = "font-display text-base font-semibold leading-none tracking-heading text-ink";

/**
 * The homepage hero, on the page's own background: one big line in the middle, the button and the creators who already have a page, and
 * four pieces of the product in the corners (new support, the amount picker, a page link, a monthly goal).
 * buymeatokens is a support platform, so the words say support and cover, never buy.
 */
export function HomeHero({ creators }: { creators: CreatorChip[] }) {
  const t = useT();
  return (
    <section className="relative isolate overflow-hidden">
      <HeroDepth className="wrap relative flex min-h-[calc(100svh-69px)] flex-col items-center justify-center py-12 text-center md:min-h-[calc(100svh-85px)] [@media(max-height:720px)]:py-6">
        <div className="mx-auto w-full max-w-[1240px]">
          {/* Above the line: new support on the left, the page link on the right. */}
          <div className="mb-7 flex items-end justify-center lg:mb-6 lg:justify-between lg:px-[2%] [@media(max-height:720px)]:lg:mb-3">
            <Piece className="" depth={1} rotate={-5} delay={160}>
              <div className="flex items-center gap-3">
                <TokenCoin className="size-10" />
                <div className="space-y-1.5">
                  <p className={LABEL}>{t("New support · just now")}</p>
                  <p className={VALUE}>+{t("{units} AI tokens", { units: "3M" })}</p>
                </div>
              </div>
            </Piece>
            <Piece className="mb-5 max-lg:hidden" depth={0.8} rotate={4} delay={200} decorative={false}>
              <div className="flex items-center gap-1 text-sm">
                <Link href="/ataturk" className="group inline-flex min-h-10 items-center gap-3 rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  <IconTile size="sm" tone="soft"><LinkIcon /></IconTile>
                  <span>
                    <span className="text-muted">buymeatokens.com/</span>
                    <span className="font-semibold text-ink group-hover:underline">ataturk</span>
                  </span>
                </Link>
                <CopyIconButton
                  value="https://buymeatokens.com/ataturk"
                  label={t("Copy Atatürk page link")}
                  size="lg"
                  tone="plain"
                />
              </div>
            </Piece>
          </div>

          <RevealLines
            as="h1"
            label={t(HERO_SLOGAN)}
            afterLoad
            delay={120}
            stagger={140}
            className={`${tokenStyles.headline} display ${HERO_TITLE_SIZE}`}
            lines={[
              // Four lines on a phone, so the headline stays big; two from sm up, kept short enough for a laptop screen.
              <Fragment key="ship">{t.rich("You ship{br} the code.", { br: PHONE_BREAK })}</Fragment>,
              <Fragment key="tokens">
                {t.rich("They cover the{br} {coin} {tokens}", {
                  br: PHONE_BREAK,
                  coin: <FlippableToken />,
                  tokens: <span className={`${tokenStyles.hologram} text-iris dark-theme:text-muted`}>{t("AI tokens.")}</span>,
                })}
              </Fragment>,
            ]}
          />
          <Reveal afterLoad delay={380} className="mx-auto mt-7 max-w-[35rem] text-base leading-relaxed text-prose md:mt-8 md:text-xl [@media(max-height:720px)]:md:mt-5">
            {t("A support page and README badge for developers who build with AI. Every payment goes straight to you.")}
          </Reveal>

          {/* Under it: the amount picker, the call to action, the monthly goal. */}
          <div className="mt-10 grid items-center gap-8 md:mt-12 lg:grid-cols-[1fr_auto_1fr] [@media(max-height:720px)]:md:mt-6">
            <Piece className="justify-self-start max-lg:hidden lg:ml-[4%]" depth={0.6} rotate={4} delay={240}>
              <p className={LABEL}>{t("Choose an amount")}</p>
              <div className="mt-3 flex gap-2">
                {SUPPORT_BUNDLES.map((n) => (
                  <span
                    key={n}
                    className={`${bundleTile("preview", n === SUPPORT_BUNDLES[1])} w-14 ${VALUE}`}
                  >
                    {n}M
                  </span>
                ))}
              </div>
              <p className={`mt-3 ${LABEL}`}>{t("AI tokens")}</p>
            </Piece>
            <Reveal afterLoad delay={480} className="w-full">
              <HeroCta creators={creators} />
            </Reveal>
            <Piece className="justify-self-end max-lg:hidden lg:mr-[4%]" depth={1.2} rotate={-4} delay={280}>
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" className="stroke-track" strokeWidth="4" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    className="stroke-fuel"
                    strokeWidth="4"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray="60 100"
                  />
                </svg>
                <div className="space-y-1.5">
                  <p className={LABEL}>{t("Monthly goal")}</p>
                  <p className={VALUE}>
                    30M <span className="text-muted">/ 50M</span>
                  </p>
                </div>
              </div>
            </Piece>
          </div>
        </div>
      </HeroDepth>
    </section>
  );
}
