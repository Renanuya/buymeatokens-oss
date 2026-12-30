# Design system

Every button, field, card and dialog on the site comes from one shared place. Then a change is made once, and screens
can't drift apart. That goes for sizes as much as for colours: an icon, a gap or a corner is never "a bit bigger here".

**Before you write a class for something people see, look it up here.** If it's in the tables, use it. If it isn't, don't
make up a value: see [When something is missing](#when-something-is-missing). A few things are
[different on purpose](#what-stays-different).

## Which part to use

| You need | Use | From `src/components/` | Don't write |
|---|---|---|---|
| A button, or a link that looks like one | `Button` | `ui/button` | `btn-line px-4 py-2 text-xs` |
| The submit button of a `<form action={…}>` | `SubmitButton` | `submit-button` | your own "Saving…" state |
| What another button says while it works | `Working` inside `Button` | `ui/button` | a spinner and a word side by side |
| A button or a link that is only an icon | `IconButton` | `ui/icon-button` | `grid size-8 place-items-center …` |
| A link that reads as text | `TextLink` | `ui/text-link` | `underline underline-offset-2 …` |
| A button that reads as text, like "Undo" | `TextButton` | `ui/text-link` | a `<button>` with an underline |
| The way back to a list | `BackLink` | `ui/text-link` | an arrow beside a `TextLink` |
| A label, its field and its error | `Field` with `Input` or `Textarea` | `ui/field` | a `<label>` and ids by hand |
| Formatting buttons for a field that takes Markdown | `MarkdownToolbar`, in the `aside` of `Field` | `markdown-toolbar` | your own row of buttons |
| A field with an icon, "$" or "@" in front | `InputGroup` | `ui/field` | a bordered `<div>` around an input |
| A boxed checkbox | `Checkbox` | `ui/field` | |
| Another box to pick, such as an amount | `choiceClass(picked)` | `ui/field` | your own selected border |
| An on/off setting that saves at once | `Switch` | `ui/switch` | |
| One of a few short options | `Segmented` | `ui/segmented` | |
| Light or dark | `LookSwitch` | `ui/look-switch` | a sun and a moon in a pill |
| A dropdown | `Select` | `ui/select` | a `<select className="field">` |
| Tabs or a filter that are links | `TabLinks` | `ui/tab-links` | a row of `rounded-full` links |
| Tabs that switch a panel in place | `PanelTabs` | `ui/tab-links` | `role="tab"` buttons by hand |
| Status or period links above a public list | `TabLinks variant="section" scroll={false}` | `ui/tab-links` | |
| A small suggestion to click | `Chip` | `ui/chip` | `rounded-full border px-3 py-1.5 text-xs` |
| One of a few colours | `SwatchPicker` | `ui/swatch-picker` | |
| Any colour, picked by a creator for their own page | `ColorInput` inside `Field` | `ui/color-input` | `<input type="color">`, the browser's own colour window |
| A value to drag | `Slider` | `ui/slider` | `<input type="range">` with `accent-primary` |
| Copy to clipboard | `CopyButton`, or `CopyIconButton` for the icon | `ui/copy-button` | `navigator.clipboard` |
| A card | `Card`, with `CardHead` for its title row | `ui/card` | `rounded-2xl border border-line bg-surface p-5` |
| A card that is dark in both themes | `Card tone="night"`, with `NightLabel` and `NightRing` | `ui/card` | `bg-night text-white/60` |
| The title of a part of a page, a card or a dialog | `Heading` | `ui/heading` | `text-2xl font-semibold tracking-tight` |
| A page's heading | `PageTitle`, or `CompactTitle` on a narrow dashboard page | `page-title` | |
| Roadmap, Directory or Leaderboard | `BrowsePage` with a short title and description, then the controls and results | `page-title` | |
| A dialog | `Dialog` with `DIALOG_BODY` and `DialogActions`; `DialogHead` when it scrolls under its title | `ui/dialog` | your own scroll lock, Escape key or padding |
| "Are you sure?" | `ConfirmDialog` | `ui/dialog` | |
| A menu under the header | `MENU`, `MenuLink`, `MenuSubmit`, `MenuControl`, `MenuLine` | `ui/menu` | |
| Something people have to know, in a card | `Notice` | `ui/notice` | a bordered box with an info icon |
| An error, "Saved", or a short note under a form | `Message`, `FormMessage` | `form-message` | red text or a red box |
| A status dot, a small tag or number | `Status`, `Pill` | `ui/status` | `size-2.5 rounded-full bg-emerald-500` |
| Something a creator earned, beside their name | `Badge` | `ui/badge` | your own pill with an icon |
| Someone's picture or initials | `Avatar` | `avatar` | `size-9 rounded-full! text-xs` |
| An icon on a tile | `IconTile` | `ui/icon-tile` | `grid size-9 place-items-center rounded-lg` |
| How far something is | `ProgressBar` | `ui/progress-bar` | |
| A card, a section, the header or the body of something to read | `PostCard`, `BlogSection`, `PostHeader`, `PostBody` | `blog-parts` | a second blog layout |
| A list with nothing in it | `EmptyState` | `empty-state` | |

Each file has a short comment on when to use what. These are the choices:

| Part | You choose |
|---|---|
| `Button`, `SubmitButton` | `look`, and `size` when it isn't 48px |
| `TextLink`, `TextButton` | `look`: `inline`, `quiet` or `arrow` |
| `IconButton`, `CopyIconButton` | `size`: `sm` 32px, `md` 36, `lg` 40 or `xl` 44; `tone`: `plain`, `inset` (on a gray box) or `outline`; `shape`: `square` or `round` |
| `Card` | `inset`: `standard`, `compact` or `none`; `tone`: `plain` or `night` |
| `Heading` | `size`: `section` (24px, 28 from sm) or `card` (20px); `as` for the level |
| `Avatar` | `size`: `xs` 32px, `sm` 40, `md` 44, `lg` 56 to 64 or `hero`; `round` |
| `IconTile` | `size`: `sm` or `lg`, and `tone`: `soft`, `strong` or `quiet` |
| `IconButton`, `Switch`, `Segmented`, `TabLinks`, `SwatchPicker`, `LookSwitch` | `label`, for screen readers |
| `Status`, `Pill` | `state`: `on`, `warning` or `off`; `tone`: `accent` or `quiet` |
| `Message` | `tone`: `error`, `success`, `info` or `warning` |
| `Badge` | `tone`: `foil` (early supporter), `night` (contributor) or `lilac`, and `icon`, a `SolidGlyph` name |

`className` is for **layout only**: margin, width, placement. If you want to change a colour, height, padding or font size,
you probably want another choice from the table. `Dialog` takes its width there, and `CopyButton` and `CopyIconButton` take
none.

### Buttons

```tsx
<Button look="primary" href="/apply">Create your page</Button>
<Button look="secondary" size="sm" type="button" onClick={test}>Send test</Button>
<SubmitButton look="danger" pendingText="Deleting…">Delete my account</SubmitButton>
```

| `look` | When |
|---|---|
| `primary` | The one main action on a screen |
| `brand` | The main action for payments and photos (iris; white in the dark theme) |
| `secondary` | Everything beside the main action |
| `ghost` | Cancel, undo |
| `danger` | Can't be undone |

| `size` | Height | When |
|---|---|---|
| `xs` | 32px | Inside a list row |
| `sm` | 40px | In a card or a dialog |
| `md` | 44px | Beside a field |
| `lg` | 48px | The default |
| `xl` | 52px | The main button of a page: pay, sign up |

A label and its icon are 8px apart in every look. On a night card the same looks work: `primary` turns white there.

A `Button` without `href` must say `type="button"` or `type="submit"`. HTML's own default is submit, which has sent
forms by accident; TypeScript reminds you. A form with `onSubmit` and its own pending state uses `<Button type="submit">`
with `<Working>` inside: `SubmitButton` only knows about `<form action={…}>`.

### Fields

```tsx
<Field id="email" label="Email" error={errors.email}>
  {(control) => <Input {...control} name="email" type="email" autoComplete="email" />}
</Field>
```

`Input`, `Select` and `InputGroup` are 44px high, the same as a `md` button or an `xl` icon button beside them. `Field`
connects the label, hint and error to the input for screen readers. With `hideLabel` only they get the label. Keep `name`,
`autoComplete`, `inputMode` and `maxLength` exactly as they were when you move a field.

## Colours

Colours are named by role in [`src/app/theme.css`](../src/app/theme.css) and change with the light and dark theme on their
own. Never use a hex colour, Tailwind's palette (`emerald-500`, `zinc-300`), plain white or black, or a see-through
version of a token (`text-ink/75`, `bg-white/10`).

| For | Use |
|---|---|
| Titles, labels, what people came for | `text-ink` |
| Long text: a blog post, the Terms, a creator's description, the line under a page's title | `text-prose` |
| Everything quieter: hints, dates, captions, icons beside text | `text-muted` |
| Text and icons in the brand's colour | `text-accent-text` |
| Page, card, raised panel, quiet box | `bg-paper`, `bg-surface`, `bg-raised`, `bg-tile` |
| Hairlines | `border-line` |
| The edge of a field or a button | `border-field-edge`, `border-button-edge` |
| Errors | `text-danger-text` |

Inside `<Card tone="night">` the same names give the dark theme's values, so nothing there needs a colour of its own.

Emails, link previews and the supporter wall can't read CSS. They take the same colours from
[`src/lib/palette.ts`](../src/lib/palette.ts); `tests/palette.test.ts` fails when a value there differs from `theme.css`,
or when an email or a link preview uses a colour of its own. The logo is drawn in [`src/lib/coin.ts`](../src/lib/coin.ts).

## Sizes, corners and shadows

The site's own steps are in [`src/app/globals.css`](../src/app/globals.css). Take the nearest one; there is nothing in
between.

| Text | Size | For |
|---|---|---|
| `text-2xs` | 11px | A pill, the initials in a small avatar, a chart's axis |
| `text-xs` | 12px | Hints, captions, a badge |
| `text-note` | 13px | Small buttons, quiet links, the lines in a setting |
| `text-sm` | 14px | Labels, buttons, most text in a card. No label is smaller |
| `text-lead` | 15px | A line that leads a list row or a card |
| `text-base` | 16px | Text on a page |
| `text-lg` | 18px | A small heading inside a card or a long text |
| `text-xl` | 20px | `Heading size="card"` |
| `text-2xl`, `text-title` | 24, 28px | `Heading size="section"`, `CompactTitle` |
| `text-4xl`, `text-5xl` | 36, 48px | `PageTitle` without an eyebrow |
| `text-heading` | 40 to 64px | `PageTitle` with an eyebrow, a part of the homepage |
| `text-display` | 48 to 104px | The title of a page that introduces the site |

Headings are `font-display` with `tracking-heading`; `.display` sets the biggest ones. Nothing else changes its letter
spacing, and nothing is in all caps.

| Corners | Size | For |
|---|---|---|
| `rounded-lg` | 8px | Icon buttons, small tiles, a 32px avatar |
| `rounded-xl` | 12px | Fields, choices, avatars, boxes inside a card |
| `rounded-panel` | 16px | Cards and menus |
| `rounded-dialog` | 20px | Dialogs, the setup's card, the big avatar |
| `rounded-full` | | Buttons, pills, dots |

| Shadow | For |
|---|---|
| `shadow-raised` | A small lifted piece, such as the picked tab |
| `shadow-card` | A card under the pointer |
| `shadow-menu` | A menu, a toast, a card that floats over a page |
| `shadow-dialog` | A dialog, or the one card a page is about |

`max-xs:` is a phone under 360px. Things in a row share one height: 32, 36, 40, 44, 48 or 52px.

## Icons

Use `SolidGlyph` from `src/components/glyph.tsx` for [Font Awesome Free](https://fontawesome.com/license/free)
Solid and Brands icons, always filled. It inherits the text color and hides the drawing from screen readers. Give the
surrounding control a visible name or use a labeled `IconButton`.

An icon has one of three sizes. It goes by the text beside it, so it never stands taller than its line:

| Size | Write | For |
|---|---|---|
| 12px | `className="size-3"` | Beside 11 and 12px text (a badge, a hint, an `xs` button), and an arrow, chevron, plus or x that belongs to a label. `ArrowUpRight` is 12px on its own |
| 16px | nothing, it's the default | Beside 13 to 18px text, alone in an `IconButton`, in `IconTile size="sm"`, at the end of a list row |
| 20px | `className="size-5"` | In `IconTile size="lg"`, and the phone menu's button |

Artwork is not an icon: the coin in a headline, the drawings on the homepage and a picture of a page have their own sizes.

Keep existing icon keys stable because creators can save them with their profile. To add a drawing, update the list in
`scripts/build-font-awesome.mjs`. In a temporary folder, run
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

It reads class names in components, and colours, text sizes, corners and shadows in CSS files. It can't see everything: two
right values can still be the wrong pair, such as a 16px icon beside 12px text. Look at the screen.

## Move an old one over

Before:

```tsx
<button type="button" onClick={() => run(testWebhook)} className="btn-line px-3 py-1.5 text-xs">Send test</button>
```

After:

```tsx
<Button look="secondary" size="xs" type="button" onClick={() => run(testWebhook)}>Send test</Button>
```

1. Change only what the issue names. Keep the text, `aria-*`, `name`, `disabled` and click handlers.
2. Look at the screen in the light and dark theme, at 1440px and 390px. If it moved more than the issue says, tell us in the
   pull request instead of adding classes to undo it.
3. Run `npm run check:ui -- --update`, then `npm run check:typography`, `npm run typecheck` and `npm test`.
4. Open the pull request with before and after screenshots at both widths.

## What stays different

`ALLOWED` in `scripts/check-ui.mjs` lists each of these with its reason. Adding one needs a maintainer's yes.

- **Other brands:** the colours of PayPal, Stripe, USDC, Base, Discord and YouTube, and GitHub's page in a README preview.
- **The coin and the logo,** with the loading screen.
- **README badges:** creators pick their colours, and the badges are already in other people's READMEs.
- **Creator badges** keep their foil and night design; their size, text and icon are `Badge`'s.
- **The homepage's artwork:** the hero's drawings, the shadow and cursor of the payment demo. Also the Atatürk page's
  composition.
- **Chart bars and choice tiles,** which are buttons but look like data or a picture.
- **A creator's own look:** on their page, inside `CreatorLook`, a creator's picks take the place of the
  tokens' values: colours, and one of the site's own fonts, corners, edges and shadows. Never a size. The parts stay the same and still use the tokens. Every colour comes from `src/lib/look.ts`, which keeps
  text readable in both themes; the site's header and footer are outside it.
- **Fields on phones** have 16px text, because iOS zooms into anything smaller.

## When something is missing

One-off art (the homepage's hero, the coin) stays as it is. If the same thing appears in a second place and no part here
fits, open an issue before adding a part, a `look`, a `size` or a token: a maintainer decides. A new one comes with a real
use, a line in the tables above and a test.
