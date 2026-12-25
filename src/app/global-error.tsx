"use client";

import { CrashPage } from "@/components/crash-page";
import { HtmlFlags, InlineScript } from "@/components/inline-script";
import { THEME_SCRIPT } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

/**
 * The last resort, when the root layout or error.tsx itself crashes. It replaces the whole document, so it brings its
 * own styles, fonts and saved theme, and leaves out the footer, which may be what crashed.
 */
export default function GlobalError() {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">
        <HtmlFlags />
        <CrashPage />
      </body>
    </html>
  );
}
