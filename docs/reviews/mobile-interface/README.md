# Mobile interface proposal — issue #122

Baseline: `6835ec8` on upstream `main`. This is a design proposal for maintainer review; #122 is currently marked `status: needs design`.

## Audit before implementation

The findings below come from source inspection and the existing 390px screenshot in `../creator-profile-ui/after-mobile.png`. They are not a claim that new browser checks have passed.

| Area | Concrete finding | Proposed correction |
| --- | --- | --- |
| Profile header | Avatar and all statistics/badges share one flex row. At 320px, 48px page gutters, a 64px avatar and a 16px gap leave only 192px for the name, statistics and badges. | Keep avatar/name together; let statistics and badges use the full phone width. Preserve the desktop composition. |
| Support card | A truncated single-line heading hides the recipient/action. At 320px, page/card gutters plus the avatar leave about 166px for the title. | Allow the title to wrap; reduce phone-only card padding. |
| Amount selection | Four columns compete for the 320px card's inner width; prices are 11px, and the custom input has no persistent visible label. | Three readable preset tiles and a separately labelled custom amount row on phones. |
| Optional fields | The full optional name/message form sits before payment controls on every phone visit. Adding visible field labels would further lengthen this path. | Put those optional fields behind an explicit phone disclosure. Keep them visible on desktop and retain values when collapsed. |
| Supporter details | Outer card padding, a 40px avatar column, message padding and reply indentation stack. A 320px page can leave roughly 150px for message text. | Put messages below the avatar/name row on phones and simplify the reply rail. |
| Touch targets | Menu trigger is 36px; thread actions are 32px; payment method controls are about 36px. | Give interactive controls at least 44px on phones, with visible focus states. |
| Payment selector | `tablist`/`tab` roles are used without associated tab panels or tab keyboard behavior. | Use a labelled group of native toggle buttons with `aria-pressed`. |
| About copy | Justified 18px text creates large word gaps on narrow lines (visible in the existing screenshot). | Use start alignment and 16px body text on phones, retaining desktop typography. |
| Badge labels | Both badge labels are 12px; contributor mark uses stroked geometry. | Use 14px labels and the existing filled icon set. |

## Design constraints

Paper background, white cards, ink headings, iris selection/primary action and lilac supporting surfaces. Keep the existing content order and payment calculations. No new dependencies, sticky payment overlay or payment/backend changes. Use the shared `ProfileStat` marks and spacing. Section headings remain 24px on phones and 28px on larger screens. Shared page gutters become 16px below 640px; larger breakpoints retain their existing gutters. This shared change also needs regression checks on other phone screens.

## Reproducible local preview

Run `node scripts/review-mobile.mjs` after `npm ci`. The baseline commit `6835ec8` must be present in the local Git history.

- After: http://localhost:3031
- Before: http://localhost:3032

Each page includes 320/360/390/430px frames, a full-width view, and default, long-content, empty, disabled-payments and site-navigation scenarios. Use full-width view at 768/1024/1440px for desktop comparison. Both versions use the same synthetic data in `fixture.ts` and their own source/CSS. Payments are disabled by the existing preview mode.

The script creates separate temporary review apps next to the checkout, outside tracked source. It does not copy environment files, and its child processes receive an unreachable localhost database URL. Ctrl+C stops both servers. No preview route is shipped in the product.

## Validation matrix

Target widths: 320, 360, 390, 430, 768, 1024 and 1440px. Check normal and long names, both badges, long URLs, multiline messages/replies, empty support, all payment methods, disabled payments, keyboard focus and menu dismissal.

Browser connection was unavailable during this review. Fresh mobile Chrome/Safari checks and before/after captures are pending; the historical screenshot is a reference, not a new baseline capture. HTTP 200 responses for both isolated fixtures verify server rendering, not layout, interaction or hydration.

Automated checks passed on Node 26.13.1: typography policy, TypeScript, full Vitest suite (50 files / 942 tests, `--maxWorkers=4`), and production build with the unreachable localhost database URL. Five new tests cover disclosure associations, label associations across multiple forms, payment-selector semantics, disabled-payment state and preservation/escaping of long supporter content.

The first Node 26 test run overlapped the build and hit the existing account-deletion test's 5-second timeout. The full suite passed when rerun after the build with four workers; the timeout was not raised and no unrelated test was changed.

Browser verification must additionally cover amount/method switching, optional-field value preservation, focus order, menu dismissal, horizontal overflow and the wider impact of shared gutters. HTTP smoke checks passed for all five after scenarios and the before fixture; this does not substitute for those browser checks.
