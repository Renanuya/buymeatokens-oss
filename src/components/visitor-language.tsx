import type { ReactNode } from "react";
import { LanguageProvider } from "@/lib/i18n/client";
import type { Language } from "@/lib/i18n/languages";
import { translationsFor } from "@/lib/i18n/server";

/** The outermost element of a page that opens in the visitor's language, from visitorT. `className` is for layout only. */
export function VisitorLanguage({ language, className, children }: { language: Language; className: string; children: ReactNode }) {
  return (
    <LanguageProvider language={language} translations={translationsFor(language)}>
      {/* <html> says "en" until JavaScript runs: the layout it is in is shared with prerendered pages. */}
      <div lang={language} className={className}>
        {children}
      </div>
    </LanguageProvider>
  );
}
