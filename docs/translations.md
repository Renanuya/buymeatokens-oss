# Fix a translation

Most translations on buymeatokens.com haven't been read by a native speaker yet. If something is wrong or sounds odd in
your language, please tell us or change it. You don't need to know how to code.

## Tell us

Fill in the [translation form](https://github.com/Renanuya/buymeatokens-oss/issues/new?template=translation.yml): what it
says now, and what it should say. You can write in your own language.

## Change it yourself, in the browser

You need a GitHub account and nothing else.

1. Open the file of your language:

   | Language | File | We speak to people as |
   |---|---|---|
   | German | [de.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/de.ts) | du |
   | Spanish | [es.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/es.ts) | tú |
   | French | [fr.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/fr.ts) | vous |
   | Portuguese (Brazil) | [pt.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/pt.ts) | você |
   | Turkish | [tr.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/tr.ts) | sen |

   The questions and answers on the homepage are in
   [home-faq.ts](https://github.com/Renanuya/buymeatokens-oss/edit/main/src/lib/i18n/home-faq.ts), for all languages.
2. If GitHub asks, press **Fork this repository**. That makes your own copy to work in.
3. Find the text with Ctrl+F (Cmd+F on a Mac) and change only the part after the colon, between the quotes:

   ```ts
   "Back to {name}": "Zurück zu {name}",
   //  English, leave it  |  yours to change
   ```

4. Press **Commit changes**, then **Propose changes**, then **Create pull request**. Give it a title such as
   `fix(i18n): correct two German texts`, and say in a sentence, in English, what was wrong.

The automatic checks tell you if something broke. We read it, and it is on the site once it is merged. A pull request that
only corrects translations doesn't need an issue first, and no screenshots either.

## Good to know

- **Keep what is in curly brackets**, such as `{name}`, `{amount}` or `${offer}`, spelled exactly like that. The site puts a
  name or a number there. You may move it to where your language needs it. `{br}` is a line break on phones.
- **Write `\"` for a double quote** inside a text. Other quotes, such as ’ or „“, need nothing.
- **Keep it about as long as the English.** Buttons and headlines have little room, above all on a phone.
- **Write the way people speak**, and keep to the form of address in the table.
- **Don't change what a text promises**, above all about money, fees and free access. If the English itself is wrong, use the
  form.
- **Legal texts stay in English** ([why](legal.md#texts-and-translations)). What creators and supporters write is never
  translated.

Your language isn't here? Suggest it in
[Discussions → Ideas](https://github.com/Renanuya/buymeatokens-oss/discussions/categories/ideas). How translations work in
the code is in [languages.md](languages.md).
