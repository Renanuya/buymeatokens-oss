import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LegalFooter } from "@/components/legal-footer";
import { SignatureIntro } from "./signature-intro";
import styles from "./tribute.module.css";

const title = "Mustafa Kemal Atatürk";
const description = "Mustafa Kemal Atatürk’ün aziz hatırasına. Saygı, özlem ve minnetle. A memorial to the founder of the Republic of Türkiye.";
const portraitSource = "https://commons.wikimedia.org/wiki/File:Portret_van_de_Turkse_leider_Mustafa_Kemal_Ataturk_(Atat%C3%BCrk_Kemal_Pascha)_(1881-1938)_gekleed_in,_SFA003017799.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ataturk" },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/ataturk",
    images: [{ url: "/ataturk/portrait.webp", width: 2641, height: 4043, alt: "Mustafa Kemal Atatürk" }],
  },
  twitter: { card: "summary", title, description, images: ["/ataturk/portrait.webp"] },
};

export default function AtaturkPage() {
  return (
    <div className={styles.tribute}>
      <a className={styles.skipLink} href="#main">Skip to content</a>
      <SignatureIntro />

      <header className={styles.header}>
        <Link href="/" prefetch={false}>buymeatokens</Link>
      </header>

      <main className={styles.memorial} id="main" lang="tr">
        <figure className={styles.portrait}>
          <Image
            src="/ataturk/portrait.webp"
            alt="Mustafa Kemal Atatürk’ün fraklı arşiv portresi"
            width={2641}
            height={4043}
            sizes="(max-width: 600px) calc(100vw - 48px), 520px"
            quality={90}
            preload
          />
        </figure>

        <div className={styles.identity}>
          <h1>Mustafa Kemal Atatürk</h1>
          <p>1881 <span>—</span> 1938</p>
        </div>

        <blockquote className={styles.quote}>
          <p>“Yurtta sulh,<br />cihanda sulh.”</p>
        </blockquote>

        <section className={styles.remembrance} aria-labelledby="remembrance-title">
          <h2 id="remembrance-title">Anısına</h2>
          <p>Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk’ü<br className={styles.desktopBreak} /> saygı, özlem ve minnetle anıyoruz.</p>
        </section>
      </main>

      <div className={styles.credits}>
        <details>
          <summary>Sources & credits</summary>
          <div>
            <a href={portraitSource} target="_blank" rel="noopener noreferrer">Portrait · Spaarnestad Photo archive · Public domain</a>
            <a href="https://commons.wikimedia.org/wiki/File:Signature_of_Mustafa_Kemal_Atat%C3%BCrk.svg" target="_blank" rel="noopener noreferrer">Signature · Public domain</a>
            <a href="https://www.mfa.gov.tr/turkish-foreign-policy-during-ataturks-era.en.mfa" target="_blank" rel="noopener noreferrer">Peace principle · Ministry of Foreign Affairs</a>
          </div>
        </details>
      </div>
      <div className={styles.legalFooter}><LegalFooter /></div>
    </div>
  );
}
