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

## Full-site local preview

Run `node scripts/review-mobile.mjs` after `npm ci`. The baseline commit `6835ec8` must be present in the local Git history.

- Review desk: http://localhost:3031/mobile-review

The compact toolbar selects the page, phone model, orientation, fit/100% scale and before/new version. One iframe remains on screen and its links navigate within that viewport. Resizing the viewport does not reload its content. The viewport dimensions are CSS pixels; this is a responsive review tool, not Safari/Chrome device emulation.

The desk contains Home, creator profiles, Directory/search, Leaderboard, Roadmap, Blog/article, About, platform comparisons, Atatürk, all five dashboard tabs, Login, all eight setup steps, Taxes, Terms and Privacy. Both versions render their real page components and layouts. A review-only in-memory PGlite adapter supplies synthetic creators, support, replies and visit analytics. A review-only persona route opens visitor/creator/setup screens without real sign-in. Payment controls use preview mode; provider calls are blocked in the disposable copies.

The script creates separate temporary review apps next to the checkout, outside tracked source. It copies only source, public assets and content, never environment files. It reuses cached font assets from a previous build when available. The database, session and GitHub adapters are written only into those copies. Ctrl+C stops both servers. No preview route, authentication override or database adapter is shipped in the product.

HTTP smoke check: `node scripts/mobile-review/smoke.mjs` (new) or append `http://127.0.0.1:3032` (before). It checks all 30 selected routes using local demo personas and refuses remote hosts.

## Additional site audit

- The homepage guide carousel still used 24px negative margins after shared gutters became 16px; align its margins and scroll padding with the phone gutter.
- Large full-screen section minimums, generous section spacing and nested demo padding make the phone homepage unnecessarily tall; reduce those phone-only values and retain desktop rhythm.
- Marketing/footer links, demo payment choices, analytics ranges, dashboard tabs and copy/open controls need consistent touch sizes and focus visibility.
- Directory filters consume four stacked phone rows and have intrinsic-width selects at tablet widths; use a two-column filter row and keep search/action full-width until desktop.
- Earnings range controls also used incomplete tab semantics; use native toggle buttons, matching the support form.
- Account menus need a viewport-relative maximum height/width so long menus remain reachable on short phones and landscape screens.

## Compact landing content

Below 1024px the homepage now has its own content hierarchy: a short value statement and creation action, one card explaining the support page/README badge, and one real creator link (Directory when there is no creator data). The large demo form, FAQ list, guide cards and community promotion belong to the desktop presentation rather than the compact landing flow. The mobile introduction is immediate; its preloader is hidden.

The public-page phone footer uses Explore, FAQs and About links, plus a native disclosure containing the unchanged payments notice and the existing legal links. Questions are available at `/faq`, sharing the original answers and access-state copy with desktop. FAQ structured data lives on that dedicated page; the sitemap and internal help links point there. Older mobile `/#faq` links redirect to it.

The review desk includes FAQs. In Before mode this selection opens the old homepage's FAQ anchor, because that baseline has no standalone FAQ route. Responsive content uses CSS visibility; no claim is made that hidden desktop JavaScript is removed from the mobile bundle.

## Navigation and transition review

The dashboard's horizontal phone row hid destinations off-screen. One responsive navigation now keeps Overview, Analytics, Page, Payments and Account visible in a fixed phone bottom bar, in the same order as desktop. Filled icons accompany readable labels; the current section has a background, darker text and `aria-current="page"`. Matching respects path boundaries and keeps Overview exclusive to its own route. Admin remains available in the account disclosure for authorized users and in desktop navigation.

The shell reserves the bottom bar's height and device safe area. The editor's sticky Save/Preview actions sit above it, and focus/anchor scrolling leaves room for it. A skip link reaches the dashboard content. The public-page action is reachable from the phone header as a labelled icon button.

Public and dashboard navigation use Next links with pending feedback. Site navigation identifies the current section, including blog articles. The avatar dropdown is an ordinary navigation disclosure rather than an incomplete ARIA menu: it has a named trigger, a connected hidden panel, Escape focus return, outside-pointer dismissal and dismissal when focus or navigation leaves it. The native phone disclosure also closes when focus leaves or the route changes.

Setup Back, Skip and Continue retain their actions and logical order, with a full-width primary row on phones when Skip is present. All three controls are 48px tall. Dashboard card actions have explicit labels and 44px minimum targets. README tabs implement arrow, Home and End navigation, one tab stop, connected panels and URL hashes; all builders remain mounted so switching tools preserves their options. The page preview uses a native modal dialog for focus containment and background inertness, with Back and Save controls; Save closes the dialog before form validation runs. The preview brand is static so it cannot accidentally navigate away from an unsaved draft.

References: [WAI disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), [WAI tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), [WAI modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). These guide the interaction choices; this review is not a WCAG conformance certification. The server-side dashboard reconciliation delay tracked in #147 is separate from the navigation feedback.

Manual checks still required: all five phone destinations at 320–430px, active states on direct/nested URLs, pending feedback during slow transitions, keyboard Tab/Shift+Tab and menu Escape return, tab arrow wrapping and selection persistence, native Back/Forward/hash navigation, preview focus containment/return and invalid-field focus after Save, sticky actions above bottom navigation, and portrait/landscape safe areas.

## Validation matrix

Target widths: 320, 360, 390, 430, 768, 1024 and 1440px. Check normal and long names, both badges, long URLs, multiline messages/replies, empty support, all payment methods, disabled payments, keyboard focus and menu dismissal.

Browser connection was unavailable during this review. Fresh mobile Chrome/Safari checks and before/after captures are pending; the historical screenshot is a reference, not a new baseline capture. HTTP 200 responses for both isolated fixtures verify server rendering, not layout, interaction or hydration.

Automated checks passed on Node 26.13.1: typography policy, TypeScript, full Vitest suite (52 files / 970 tests, `--maxWorkers=4`), and production build with the unreachable localhost database URL. Regression coverage includes disclosure/label associations, support/earnings selector semantics, disabled-payment state, long supporter content, compact landing links/fallbacks, FAQ structured data/access-state wording, navigation route boundaries/current states, admin-link visibility, named account disclosure controls and tab/panel associations. Navigation tests verify server-rendered semantics; keyboard and native-dialog behavior still need browser verification.

The first Node 26 test run overlapped the build and hit the existing account-deletion test's 5-second timeout. The full suite passed when rerun after the build with four workers; the timeout was not raised and no unrelated test was changed.

Browser verification must additionally cover amount/method switching, optional-field value preservation, focus order, menu dismissal, horizontal overflow and the wider impact of shared gutters. The review HTTP matrix now contains 31 routes including FAQs; these checks do not substitute for browser checks. The demo persona redirect was also checked for creator and visitor states.
