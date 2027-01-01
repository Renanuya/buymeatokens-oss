# Languages

To correct a text in your language, see [translations.md](translations.md). This page is about the code.

The homepage and creators' pages, paying included, open in the visitor's language: English, German, Spanish, French,
Brazilian Portuguese or Turkish. The rest of the site is still in English.

## How a language is chosen

1. The one the visitor picked in the footer, kept in the `bmt_language` cookie for a year.
2. Otherwise the first one their browser asks for (`Accept-Language`) that we have.
3. Otherwise English. Search engines and link previews ask for no language, so they always read English.

A creator's page keeps its address in every language. The homepage has one per language: `/` in English, `/tr` in Turkish
and so on (`homePath()`). Whoever opens `/` with another language is sent to theirs by `src/proxy.ts`.

What creators and supporters write is never translated, and neither are the legal texts
([legal.md](legal.md#texts-and-translations)): they stay in English, marked with `lang="en"`.

## Write a text that gets translated

English is written in the code and is also the text's name:

```tsx
import { useT } from "#language"; // server and client components alike

const t = useT();
t("Back to {name}", { name });
t.rich("{name} bought {tokens}", { name: <b>{name}</b>, tokens: "5M" }); // with elements inside
```

Add the text to `src/lib/i18n/tr.ts` first, then to the other files beside it. TypeScript fails while one is missing, and
`tests/languages.test.tsx` fails when a translation loses a `{name}` or when no code uses a text any more.

- Write whole sentences. Don't glue pieces together: other languages put them in another order.
- Singular and plural are two texts (`supporter`, `supporters`).
- Put names where they need no ending. Turkish would need a different one for each name.
- A page's own function uses `await visitorT()` from `src/lib/i18n/server.ts`, as server actions do.

## Translate another page

- **Rendered per request:** call `visitorT()` in the page, make `<VisitorLanguage language={t.language}>` its outermost
  element, and give `<SiteFooter languages />` so the picker shows.
- **Prerendered** (the directory, the blog and others): `visitorT()` reads the request, which would make the page dynamic.
  Such a page needs an address per language instead, and `pageT(language)` in place of `visitorT()`. The homepage does this:
  `src/app/home-page.tsx` is the page, and `src/app/page.tsx` and `src/app/tr/page.tsx` only name the language. Every address
  names the others in its metadata (`alternates.languages`), for search engines. When its data changes, refresh all of them
  (`HOME_PATHS`).

The homepage's questions are long and only the server needs them, so they have a file of their own:
`src/lib/i18n/home-faq.ts`. Keep the answers about money the same in every language.

Without `visitorT()` or `pageT()` every shared part stays English, so a page is never half translated.

## Add a language

Add it to `LANGUAGES` in `src/lib/i18n/languages.ts`, copy a file such as `es.ts`, translate it, and add it to
`TRANSLATIONS` in `server.ts` and to `home-faq.ts`, to the form in `.github/ISSUE_TEMPLATE/translation.yml` and to the table in `translations.md`. For the homepage, copy `src/app/tr/` under the new code, and add the code
to the lists in `src/proxy.ts` and `src/lib/site-visits.ts`. Look at the homepage at 390px and 1440px: the headline has room for
two lines there, four on a phone. Have someone who speaks it read the page.
