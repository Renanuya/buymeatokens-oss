// The languages the site's own words come in. What creators and supporters write stays as they wrote it.
// English is written in the code itself; every other language is one file beside this one (see docs/languages.md).

export const LANGUAGES = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  pt: "Português",
  tr: "Türkçe",
} as const;
export type Language = keyof typeof LANGUAGES;
export const DEFAULT_LANGUAGE: Language = "en";
export const OTHER_LANGUAGES = (Object.keys(LANGUAGES) as Language[]).filter((language) => language !== DEFAULT_LANGUAGE);

/** The language a visitor picked by hand. Without it the site follows their browser. */
export const LANGUAGE_COOKIE = "bmt_language";

export const isLanguage = (code: string): code is Language => Object.hasOwn(LANGUAGES, code);

/** The homepage in a language: "/" in English, else "/tr". No creator can have such a name: theirs take three letters or more. */
export const homePath = (language: Language) => (language === DEFAULT_LANGUAGE ? "/" : `/${language}`);

/** The homepage's addresses in every language. All of them show creators, so they are refreshed together. */
export const HOME_PATHS = (Object.keys(LANGUAGES) as Language[]).map(homePath);

/**
 * The language to show: the visitor's own pick, or the first one their browser asks for that we have ("tr-TR" counts as
 * "tr"), or English. Search engines and link previews ask for none, so they read English.
 */
export function pickLanguage(picked: string | undefined, acceptLanguage: string | null): Language {
  if (picked && isLanguage(picked)) return picked;
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)?.[1]).find(Boolean);
      return { code: tag.split("-")[0], weight: q === undefined ? 1 : Number(q) };
    })
    .filter(({ weight }) => weight > 0)
    // Stable, so equal weights keep the browser's order.
    .sort((a, b) => b.weight - a.weight);
  return wanted.map(({ code }) => code).find(isLanguage) ?? DEFAULT_LANGUAGE;
}
