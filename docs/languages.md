# Languages

Creators' pages, paying included, open in the visitor's language: English, German, Spanish, French, Brazilian Portuguese
or Turkish. The rest of the site is still in English.

## How a language is chosen

1. The one the visitor picked in the footer, kept in the `bmt_language` cookie for a year.
2. Otherwise the first one their browser asks for (`Accept-Language`) that we have.
3. Otherwise English. Search engines and link previews ask for no language, so they always read English.

The address stays the same. What creators and supporters write is never translated, and neither are the legal texts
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
- **Prerendered** (the homepage, the directory and others): not possible this way. `visitorT()` reads the request, which
  would make the page dynamic. Such a page needs an address per language.

Without `visitorT()` every shared part stays English, so a page is never half translated.

## Add a language

Add it to `LANGUAGES` in `src/lib/i18n/languages.ts`, copy a file such as `es.ts`, translate it, and add it to
`TRANSLATIONS` in `server.ts`. Have someone who speaks it read the page.
