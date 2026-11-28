import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Cormorant_Garamond } from "next/font/google";
import { SolidGlyph } from "@/components/glyph";
import { LegalFooter } from "@/components/legal-footer";
import { MemorialTimeline } from "./timeline";
import styles from "./tribute.module.css";

const editorial = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-memorial",
  display: "swap",
});

const title = "Mustafa Kemal Atatürk — A legacy without end";
const description =
  "A tribute to Mustafa Kemal Atatürk, founder of the Republic of Türkiye. Explore the life, ideas and enduring legacy of a nation’s first president.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ataturk" },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/ataturk",
    images: [{ url: "/ataturk/portrait.webp", width: 732, height: 987, alt: "Mustafa Kemal Atatürk in the 1930s" }],
  },
  twitter: { card: "summary", title, description, images: ["/ataturk/portrait.webp"] },
};

export default function AtaturkPage() {
  return (
    <div className={`${styles.tribute} ${editorial.variable}`} id="top">
      <a className={styles.skipLink} href="#main">Skip to content</a>

      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="buymeatokens home" prefetch={false}>
          <span className={styles.brandMark} aria-hidden="true">b.</span>
          <span>buymeatokens<span className={styles.brandNote}>A tribute, with gratitude.</span></span>
        </Link>
        <nav className={styles.navigation} aria-label="Tribute navigation">
          <a href="#story">His story</a>
          <a href="#legacy">The legacy</a>
          <a href="#remembrance" className={styles.navMemorial}>
            In remembrance <SolidGlyph name="arrow-up-right" />
          </a>
        </nav>
      </header>

      <main id="main">
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.overline}><span className={styles.redDot} /> The founder of modern Türkiye</p>
            <h1 className={styles.name} id="hero-title"><span>Mustafa Kemal</span>Atatürk<span className={styles.namePeriod}>.</span></h1>
            <div className={styles.lifeDates} aria-label="Born in 1881. An enduring legacy.">1881 <span>—</span> ∞</div>
            <p className={styles.heroStatement}>A nation’s beginning.<br /><em>A legacy without end.</em></p>
            <p className={styles.heroDescription}>
              A soldier, a statesman, a visionary. Remembering the man who gave a nation the courage to shape its own tomorrow.
            </p>
            <a href="#story" className={styles.discover}>
              Discover his story <span><SolidGlyph name="arrow-down" /></span>
            </a>
            <div className={styles.heroFootnote}><span aria-hidden="true">01 /</span> For the generations still to come.</div>
          </div>

          <figure className={styles.portrait}>
            <div className={styles.portraitImage}>
              <Image
                src="/ataturk/portrait.webp"
                alt="Mustafa Kemal Atatürk wearing a formal suit, photographed in the 1930s"
                fill
                sizes="(max-width: 700px) 100vw, 50vw"
                preload
              />
              <div className={styles.portraitShade} />
              <span className={styles.portraitIndex}>The man behind a new beginning.</span>
              <Image src="/ataturk/signature.svg" alt="K. Atatürk’s signature" width={220} height={80} className={styles.signature} />
              <span className={styles.portraitYear}>1881–1938</span>
            </div>
            <figcaption><span>Mustafa Kemal Atatürk</span><span>From the photographic archive, 1930s</span></figcaption>
          </figure>
        </section>

        <div className={styles.dedication}>
          <SolidGlyph name="crescent-star" className={styles.flag} />
          <p>To independence. To reason. <em>To the future.</em></p>
          <span>With respect, always.</span>
        </div>

        <section className={styles.story} id="story" aria-labelledby="story-title">
          <div className={styles.sectionHeading}>
            <div><p className={styles.overline}><span className={styles.sectionNumber}>01</span> A life that changed history</p>
              <h2 id="story-title">One life.<br /><em>A nation’s turning point.</em></h2>
            </div>
            <p>From a childhood in Salonica to the founding of a republic. Explore the moments that shaped a country.</p>
          </div>
          <MemorialTimeline />
        </section>

        <section className={styles.legacy} id="legacy" aria-labelledby="legacy-title">
          <div className={styles.sectionHeading}>
            <div><p className={styles.overline}><span className={styles.sectionNumber}>02</span> Beyond a lifetime</p>
              <h2 id="legacy-title">The ideas remain.<br /><em>The future is ours.</em></h2>
            </div>
            <p>A legacy lives in what we carry forward. In the questions we ask, the knowledge we share and the world we choose to build.</p>
          </div>
          <div className={styles.ideas}>
            <article><span className={styles.ideaIndex}>I.</span><h3>A nation’s own voice.</h3><p>A republic founded on national sovereignty. A future shaped by its people, with the responsibility to protect it passed from one generation to the next.</p><span className={styles.ideaTheme}>Independence & sovereignty</span></article>
            <article><span className={styles.ideaIndex}>II.</span><h3>A mind set free.</h3><p>Education, scientific thought and the freedom to question. The alphabet reform of 1928 became part of a wider effort to bring learning into everyday life.</p><span className={styles.ideaTheme}>Education & reason</span></article>
            <article><span className={styles.ideaIndex}>III.</span><h3>A world at peace.</h3><p>A vision that reached beyond national borders. Peace as a principle for life at home and for relations with the wider world.</p><span className={styles.ideaTheme}>Peace & humanity</span></article>
          </div>

          <div className={styles.archiveFeature}>
            <figure>
              <div className={styles.archiveImage}><Image src="/ataturk/alphabet.webp" alt="Atatürk teaching the new Turkish alphabet at a blackboard in Kayseri on 20 September 1928" fill sizes="(max-width: 700px) 100vw, 45vw" /></div>
              <figcaption><span>At the blackboard, looking forward.</span><span>Kayseri · 20 September 1928</span></figcaption>
            </figure>
            <div className={styles.quoteBlock}>
              <p className={styles.overline}>A principle beyond borders</p>
              <span className={styles.quoteMark} aria-hidden="true">“</span>
              <blockquote><p lang="tr">Yurtta sulh,<br /><em>cihanda sulh.</em></p></blockquote>
              <p className={styles.translation}>Peace at home, peace in the world.</p>
              <div className={styles.quoteAttribution}><span className={styles.redLine} /> Mustafa Kemal Atatürk</div>
              <a className={styles.textLink} href="https://www.mfa.gov.tr/turkish-foreign-policy-during-ataturks-era.en.mfa" target="_blank" rel="noopener noreferrer">Read about this principle <SolidGlyph name="arrow-up-right" /></a>
            </div>
          </div>
        </section>

        <section className={styles.remembrance} id="remembrance" aria-labelledby="remembrance-title">
          <SolidGlyph name="crescent-star" className={styles.memorialFlag} />
          <p className={styles.overline}>03 <span className={styles.memorialDivider} /> In remembrance</p>
          <p className={styles.memorialDate}>10 November 1938 <span>·</span> 09:05</p>
          <h2 id="remembrance-title">Some legacies<br /><em>have no end.</em></h2>
          <p className={styles.memorialCopy}>Remembered with gratitude.<br />Carried forward in every generation.</p>
          <Image src="/ataturk/signature.svg" alt="K. Atatürk’s signature" width={190} height={70} className={styles.memorialSignature} />
          <a href="https://www.anitkabir.tsk.tr/" target="_blank" rel="noopener noreferrer" className={styles.memorialLink}>Explore Anıtkabir <SolidGlyph name="arrow-up-right" /></a>
          <span className={styles.infinity} aria-hidden="true">∞</span>
        </section>
      </main>

      <div className={styles.footer}>
        <div className={styles.footerTop}>
          <Link href="/" className={styles.footerBrand} prefetch={false}>buymeatokens<span>A small tribute. An enduring gratitude.</span></Link>
          <a href="#top" className={styles.backTop}>Back to the beginning <SolidGlyph name="arrow-up-right" /></a>
        </div>
        <div className={styles.footerBottom}>
          <p>An independent tribute by buymeatokens.</p>
          <details className={styles.sources}>
            <summary>Sources & photographic credits</summary>
            <div>
              <a href="https://www.anitkabir.tsk.tr/" target="_blank" rel="noopener noreferrer">Anıtkabir · Life and legacy</a>
              <a href="https://commons.wikimedia.org/wiki/File:Ataturk1930s.jpg" target="_blank" rel="noopener noreferrer">Portrait, 1930s · Public domain</a>
              <a href="https://commons.wikimedia.org/wiki/File:Ataturk-September_20,_1928.jpg" target="_blank" rel="noopener noreferrer">Kayseri, 1928 · Public domain</a>
              <a href="https://commons.wikimedia.org/wiki/File:Signature_of_Mustafa_Kemal_Atat%C3%BCrk.svg" target="_blank" rel="noopener noreferrer">Signature · Public domain</a>
            </div>
          </details>
        </div>
      </div>
      <div className={styles.legalFooter}><LegalFooter /></div>
    </div>
  );
}
