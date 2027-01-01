"use client";

import { createContext, useContext, useLayoutEffect, useMemo, type ReactNode } from "react";
import { DEFAULT_LANGUAGE, type Language } from "./languages";
import { ENGLISH, translator, type T, type Translations } from "./text";

const LanguageContext = createContext<T>(ENGLISH);

/** `useT` from "#language" in client components. Outside a <LanguageProvider> it answers in English. */
export const useT = (): T => useContext(LanguageContext);

/** Around a translated page. Also names the language on <html>, which the shared layout can't know. */
export function LanguageProvider({ language, translations, children }: { language: Language; translations: Translations | null; children: ReactNode }) {
  const t = useMemo(() => translator(language, translations), [language, translations]);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = DEFAULT_LANGUAGE;
    };
  }, [language]);
  return <LanguageContext value={t}>{children}</LanguageContext>;
}
