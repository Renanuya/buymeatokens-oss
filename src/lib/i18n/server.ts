import { cache } from "react";
import { cookies, headers } from "next/headers";
import { LANGUAGE_COOKIE, pickLanguage, type Language } from "./languages";
import { ENGLISH, translator, type T, type Translations } from "./text";
import { de } from "./de";
import { es } from "./es";
import { fr } from "./fr";
import { pt } from "./pt";
import { tr } from "./tr";

const TRANSLATIONS: Record<Language, Translations | null> = { en: null, de, es, fr, pt, tr };

/** What a page hands to <LanguageProvider>, so only the visitor's own language travels to the browser. */
export const translationsFor = (language: Language) => TRANSLATIONS[language];

/** One per request and page. */
const onThisPage = cache((): { t: T } => ({ t: ENGLISH }));

/**
 * The visitor's language, for a page rendered per request and for server actions. From here on `useT` in the page's
 * server components answers in it too. Never call it on a prerendered page: reading the request would make it dynamic.
 */
export async function visitorT(): Promise<T> {
  return pageT(pickLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value, (await headers()).get("accept-language")));
}

/** A language that is known without the request, for a page with an address per language, such as /tr. */
export function pageT(language: Language): T {
  return (onThisPage().t = translator(language, translationsFor(language)));
}

/** `useT` from "#language" in server components. Pages that call neither stay English. */
export const useT = (): T => onThisPage().t;
