# Design system

Every button, field, card and dialog on the site should come from one shared place. Then a change is made once, and
screens can't drift apart.

**Before you write a class for something people see, look it up here.** If it's in the table, use it. Only the blog still
has hand-written versions (see [Move an old one over](#move-an-old-one-over)), and a few things are
[different on purpose](#what-stays-different).

## Which part to use

| You need | Use | From `src/components/` | Don't write |
|---|---|---|---|
| A button, or a link that looks like one | `Button` | `ui/button` | `btn-line px-4 py-2 text-xs` |
| The submit button of a `<form action={…}>` | `SubmitButton look="…"` | `submit-button` | your own "Saving…" state |
| A button that is only an icon | `IconButton` | `ui/icon-button` | `grid size-8 place-items-center …` |
| A link that reads as text | `TextLink` | `ui/text-link` | `underline underline-offset-2 …` |
| A button that reads as text, like "Undo" | `TextButton` | `ui/text-link` | a `<button>` with an underline |
| A label, its field and its error | `Field` with `Input` or `Textarea` | `ui/field` | a `<label>` and ids by hand |
| A field with an icon, "$" or "@" in front | `InputGroup` | `ui/field` | a bordered `<div>` around an input |
| A boxed checkbox | `Checkbox` | `ui/field` | |
| An on/off setting that saves at once | `Switch` | `ui/switch` | |
| One of a few short options | `Segmented` | `ui/segmented` | |
| A dropdown | `Select` | `ui/select` | a `<select className="field">` |
| Tabs or a filter that are links | `TabLinks` | `ui/tab-links` | a row of `rounded-full` links |
| Status or period links above a public list | `TabLinks variant="section" scroll={false}` | `ui/tab-links` | |
| A small suggestion to click | `Chip` | `ui/chip` | `rounded-full border px-3 py-1.5 text-xs` |
| One of a few colours | `SwatchPicker` | `ui/swatch-picker` | |
| Copy to clipboard | `CopyButton`, or `CopyIconButton` for the icon | `ui/copy-button` | `navigator.clipboard` |
| A card | `Card`, with `CardHead` for its title row | `ui/card` | `rounded-2xl border border-line bg-surface p-5` |
| A dialog | `Dialog` | `ui/dialog` | your own scroll lock or Escape key |
| A status dot, a small tag | `Status`, `Pill` | `ui/status` | `size-2.5 rounded-full bg-emerald-500` |
| An icon on a lilac tile | `IconTile` | `ui/icon-tile` | |
| A list with nothing in it | `EmptyState` | `empty-state` | |
| A page's heading | `PageTitle` | `page-title` | |
| Roadmap, Directory or Leaderboard | `BrowsePage` with a short title and description, then the controls and results | `page-title` | |
| An error, or "Saved" | `Message`, `FormMessage` | `form-message` | red text or a red box |

Each file has a short comment on when to use what. These choices are always written out:

| Part | You choose |
|---|---|
| `Button` | `look` |
| `TextLink`, `TextButton` | `look`: `inline`, `quiet` or `arrow` |
| `Card` | `inset`: `standard`, `compact` or `none` |
| `IconTile` | `size`: `sm` or `lg`, and `tone`: `soft` or `strong` |
| `IconButton`, `Switch`, `Segmented`, `TabLinks`, `SwatchPicker` | `label`, for screen readers |
| `Status`, `Pill` | `state`: `on`, `warning` or `off`; `tone`: `accent` or `quiet` |

`className` is for **layout only**: margin, width, placement. If you want to change a colour, height, padding or font size,
you probably want another choice from the table. Three parts differ: `Dialog` takes its width there, `CopyIconButton`'s
`className` replaces its whole look, and `CopyButton` takes none.

### Buttons

```tsx
<Button look="primary" href="/apply">Create your page</Button>
<Button look="secondary" size="sm" type="button" onClick={test}>Send test</Button>
<SubmitButton look="danger" pendingText="Deleting…">Delete my account</SubmitButton>
```

| `look` | When |
|---|---|
| `primary` | The one main action on a screen |
| `brand` | The main action for payments and photos (iris) |
| `secondary` | Everything beside the main action |
| `ghost` | Cancel, undo |
| `danger` | Can't be undone |
| `on-dark` | On a card that is dark in both themes |

| `size` | Height | When |
|---|---|---|
| `xs` | 32px | Inside a list row |
| `sm` | 40px | In a new card |
| `md` | 44px | Beside a field |
| `lg` | 48px | The default |
| `xl` | 52px | The main button of a page: pay, sign up |

Moving an old button? Take the size closest to its height today, unless the issue names one.

A `Button` without `href` must say `type="button"` or `type="submit"`. HTML's own default is submit, which has sent
forms by accident; TypeScript reminds you. A form with `onSubmit` and its own pending state uses `<Button type="submit">`:
`SubmitButton` only knows about `<form action={…}>`.

### Fields

```tsx
<Field id="email" label="Email" error={errors.email}>
  {(control) => <Input {...control} name="email" type="email" autoComplete="email" />}
</Field>
```

`Field` connects the label, hint and error to the input for screen readers. With `hideLabel` only they get the label. Keep `name`, `autoComplete`, `inputMode` and
`maxLength` exactly as they were when you move a field.

## Colours, sizes and corners

Colours are named by role in [`src/app/theme.css`](../src/app/theme.css) and change with the light and dark theme on their
own: `text-ink`, `text-muted`, `bg-surface`, `bg-paper`, `border-line`, `text-accent-text`, `bg-primary`, `text-danger-text`.
Never use a hex colour or Tailwind's palette (`emerald-500`, `zinc-300`): it stays the same in the dark theme.

Emails, link previews and the supporter wall can't read CSS. They take the same colours from
[`src/lib/palette.ts`](../src/lib/palette.ts); `tests/palette.test.ts` fails when a value there differs from `theme.css`,
or when an email or a link preview uses a colour of its own. The logo is drawn in [`src/lib/coin.ts`](../src/lib/coin.ts).

The site's own steps are in [`src/app/globals.css`](../src/app/globals.css):

| Instead of | Write |
|---|---|
| `text-[11px]`, `text-[13px]`, `text-[15px]`, `text-[28px]` | `text-2xs`, `text-note`, `text-lead`, `text-title` |
| `tracking-[-0.035em]` | `tracking-heading` |
| `text-[clamp(…)]` on a page's title | `text-heading` (up to 64px), or `text-display` on pages that introduce the site (up to 104px) |
| `text-[26px]`, `text-[32px]` on a card's title | `text-title` |
| `tracking-[-0.03em]`, `tracking-[-0.04em]`, `tracking-[-0.05em]` | `tracking-heading` |
| `rounded-[18px]`, `rounded-[20px]` | `rounded-panel` (16px, every card), `rounded-dialog` |
| `shadow-[0_1px_3px_rgba(28,28,30,0.12)]` | `shadow-raised` |
| any other `shadow-[…]` | `shadow-card` on a card, `shadow-menu` on a menu or toast, `shadow-dialog` on a dialog or the one card a page is about |
| `max-[360px]:` | `max-xs:` (under 360px) |
| `size-[18px]`, `h-[60px]` | `size-4.5`, `h-15` (Tailwind takes any quarter-rem step) |

These set the size only, so keep any `leading-*` that is there. A few titles are bigger or smaller on purpose; `ALLOWED` in
`scripts/check-ui.mjs` lists them. No step in this table? Leave the old value; don't round it. Labels are at least 14px; hints are 12px (`text-xs`), counters and small buttons 11 to 13px. New icons are filled
(`SolidGlyph`), and nothing is in all caps.

## Icons

Use `SolidGlyph` from `src/components/glyph.tsx` for [Font Awesome Free](https://fontawesome.com/license/free)
Solid and Brands icons. It inherits the text color, defaults to 16px and hides the drawing from screen readers.
Give the surrounding control a visible name or use a labeled `IconButton`. Keep existing icon keys stable because
creators can save them with their profile.

To add a drawing, update the list in `scripts/build-font-awesome.mjs`. In a temporary folder, run
`npm pack @fortawesome/fontawesome-free@7.3.1 --ignore-scripts` and unpack the archive. From the repository root,
run `node scripts/build-font-awesome.mjs /path/to/package/svgs` and map the exported drawing in `glyph.tsx`.
Check the full shape at 16px in both themes. The local subset retains the original paths and
[CC BY 4.0 attribution](../public/font-awesome.txt).

## The check

`npm run check:ui` runs on every pull request. It counts hand-written styles per file and compares them with
`scripts/ui-baseline.json`. The number may only go down:

- **You added one:** it fails and tells you which shared part to use.
- **You removed one:** it fails until you run `npm run check:ui -- --update` and commit the smaller baseline, so the old
  style can't come back.

It can't see everything: moving a text link or a text field may not change the number.

## Move an old one over

Pick an [open `good first issue`](https://github.com/Renanuya/buymeatokens-oss/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22),
which lists the file, the lines and the part to use.

Before:

```tsx
<button type="button" onClick={() => run(testWebhook)} className="btn-line px-3 py-1.5 text-xs">Send test</button>
```

After:

```tsx
<Button look="secondary" size="xs" type="button" onClick={() => run(testWebhook)}>Send test</Button>
```

1. Change only the lines in the issue. Keep the text, `aria-*`, `name`, `disabled` and click handlers.
2. Look at the screen in the light and dark theme, at 1440px and 390px. If it moved more than the issue says, tell us in the
   pull request instead of adding classes to undo it.
3. Run `npm run check:ui -- --update`, then `npm run check:typography`, `npm run typecheck` and `npm test`.
4. Open the pull request with before and after screenshots at both widths.

## What stays different

`ALLOWED` in `scripts/check-ui.mjs` lists each of these with its reason. Adding one needs a maintainer's yes.

- **Other brands:** the colours of PayPal, Stripe, USDC, Base, Discord and YouTube, and GitHub's page in a README preview.
- **The coin and the logo,** with the loading screen.
- **README badges:** creators pick their colours, and the badges are already in other people's READMEs.
- **Creator badges** with their foil design.
- **The homepage's artwork:** the hero, its big button, and the shadow and cursor of the payment demo. Also the Atatürk page.
- **Chart bars and choice tiles,** which are buttons but look like data or a picture.

## When something is missing

One-off art (the homepage's hero, the coin) stays as it is. If the same thing appears in a second place and no part here
fits, open an issue before adding a part, a `look` or a `size`. A new one comes with a real use, a line in the table above
and a test.
