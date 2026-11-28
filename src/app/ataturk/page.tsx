import type { Metadata } from "next";
import Image from "next/image";
import { AppHeader } from "@/components/app-header";
import { LegalFooter } from "@/components/legal-footer";
import { SignatureIntro } from "./signature-intro";
import styles from "./tribute.module.css";

const title = "Mustafa Kemal Atatürk";
const description = "Remembering Mustafa Kemal Atatürk, founder of the Republic of Türkiye, with respect and gratitude.";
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
      <AppHeader><SignatureIntro /></AppHeader>

      <main className={styles.memorial} id="main" lang="en">
        <figure className={styles.portrait}>
          <Image
            src="/ataturk/portrait.webp"
            alt="Archival portrait of Mustafa Kemal Atatürk in formal dress"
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
          <p className={styles.quoteLead}>“For everything in the world—for civilization, for life, for success—the truest guide is knowledge and science. To seek a guide beyond knowledge and science is carelessness, ignorance and error.</p>
          <p>Yet it is essential to understand how knowledge and science develop at every moment of our lives, and to follow their progress over time. To attempt today, thousands of years later, to apply the rules laid down in the language of knowledge and science thousands of years ago exactly as they were is surely not to live within knowledge and science.</p>
          <p>It is with great happiness that I understand that those I am addressing have grasped these truths. My happiness grows, for they have pledged to educate the new generation in their care so that it, too, may come into being in the light of truth. This is a source of pride for us all.”</p>
        </blockquote>

        <section className={styles.remembrance} aria-labelledby="remembrance-title">
          <h2 id="remembrance-title">In memory</h2>
          <p>We remember Mustafa Kemal Atatürk, founder of the Republic of Türkiye, with respect and gratitude.</p>
        </section>
      </main>

      <div className={styles.credits}>
        <div className="wrap">
          <details>
            <summary>Sources & credits</summary>
            <div>
              <a href={portraitSource} target="_blank" rel="noopener noreferrer">Portrait · Spaarnestad Photo archive · Public domain</a>
              <a href="https://commons.wikimedia.org/wiki/File:Signature_of_Mustafa_Kemal_Atat%C3%BCrk.svg" target="_blank" rel="noopener noreferrer">Signature · Public domain</a>
            </div>
          </details>
        </div>
      </div>
      <LegalFooter />
    </div>
  );
}
