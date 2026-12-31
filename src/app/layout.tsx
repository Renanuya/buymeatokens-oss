import type { Metadata } from "next";
import type { ReactNode } from "react";
import { HtmlFlags, InlineScript } from "@/components/inline-script";
import { SignupSource } from "@/components/signup-source";
import { appUrl } from "@/lib/config";
import { JS_FLAG_SCRIPT } from "@/lib/csp";
import { INTRO_SCRIPT } from "@/lib/intro";
import { SIGNED_IN_SCRIPT } from "@/lib/signed-in-hint";
import { countsSiteVisits, SITE_VISITS_SCRIPT, SITE_VISITS_SRC } from "@/lib/site-visits";
import { THEME_SCRIPT } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

// Search engine ownership tags, set per environment so no verification code lives in the repo.
const verification: Metadata["verification"] = {
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
  ...(process.env.YANDEX_SITE_VERIFICATION ? { yandex: process.env.YANDEX_SITE_VERIFICATION } : {}),
  ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: {
    // The search result title says what the product is; the brand line stays on link previews.
    default: "Buy Me a Tokens (buymeatokens) · Support Developers",
    template: "%s · buymeatokens",
  },
  description:
    "An open-source support platform for developers and makers. Fund AI tools via Stripe or PayPal with 0% platform commission.",
  applicationName: "buymeatokens",
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 },
  },
  verification,
  openGraph: {
    type: "website",
    siteName: "buymeatokens",
    title: "buymeatokens: You ship the code. They cover the AI tokens.",
    description: "Your users buy you AI tokens. Money goes straight to you, 0% platform fee.",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        {/* Every inline script here must be in HEAD_SCRIPTS (csp.ts), which the script policy allows by hash. */}
        <InlineScript html={THEME_SCRIPT} />
        <InlineScript html={JS_FLAG_SCRIPT} />
        {/* Shows "Dashboard" instead of "Create your page" to signed-in visitors on static pages; see signed-in-hint.ts. */}
        <InlineScript html={SIGNED_IN_SCRIPT} />
        {/* Hides the landing intro when it already played on an earlier visit; see intro.ts. */}
        <InlineScript html={INTRO_SCRIPT} />
        {/* Counts visits to our own pages, without cookies and never on creator pages; see site-visits.ts. */}
        {countsSiteVisits && (
          <>
            <InlineScript html={SITE_VISITS_SCRIPT} />
            <script defer src={SITE_VISITS_SRC} />
          </>
        )}
      </head>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">
        <HtmlFlags />
        <SignupSource />
        {children}
      </body>
    </html>
  );
}
