# Mobile interface proposal — issue #122

The original audit started at `6835ec8`. The refreshed before/after evidence compares upstream `1017ffa` with implementation `c14b7c4`, after merging that same upstream revision and addressing the December 1 review. This remains a design proposal for maintainer review; #122 is marked `status: needs design`.

The subsequent focus-only fix is `ae6524a`. Interaction rechecks include that fix; the exact tested revision and each screenshot's original implementation revision are recorded separately in the result files.

## Audit before implementation

The findings below were recorded from source inspection and the existing 390px screenshot in `../creator-profile-ui/after-mobile.png` before implementation. Fresh Chromium captures and interaction results are linked below.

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

Paper background, white cards, ink headings, iris selection/primary action and lilac supporting surfaces. Keep the creator page's content order and payment calculations. No new application dependencies, sticky payment overlay or payment/backend changes. Use the shared `ProfileStat` marks and spacing. Section headings remain 24px on phones and 28px on larger screens. Shared page gutters become 16px below 640px; larger breakpoints retain their existing gutters.

## Full-site local preview

Run `node scripts/review-mobile.mjs` after `npm ci`, using Node 26. The baseline commit `1017ffa` must be present in the local Git history.

- Review desk: http://localhost:3031/mobile-review

The compact toolbar selects the page, phone model, orientation, fit/100% scale and before/new version. One iframe remains on screen and its links navigate within that viewport. Resizing the viewport does not reload its content. The viewport dimensions are CSS pixels; this is a responsive review tool, not Safari/Chrome device emulation.

The desk contains Home, creator profiles, Directory/search, Leaderboard, Roadmap, Blog/article, About, Atatürk, all five dashboard tabs, Login, all eight setup steps, Taxes, Terms and Privacy. Both versions render their real page components and layouts. A review-only in-memory PGlite adapter supplies synthetic creators, support, replies and visit analytics. A review-only persona route opens visitor/creator/setup screens without real sign-in. Only payment controls use preview mode; provider calls are blocked in the disposable copies. The public creator page retains its owner controls and real like/reply server actions, with all mutations confined to the synthetic local database. CreatorPageBody itself is not put into preview mode.

The script creates separate temporary review apps next to the checkout, outside tracked source. It copies only source, public assets and content, never environment files. It reuses cached font assets from a previous build when available. The database, session and GitHub adapters are written only into those copies. Ctrl+C stops both servers. No preview route, authentication override or database adapter is shipped in the product.

HTTP smoke check: `node scripts/mobile-review/smoke.mjs` (new) or append `http://127.0.0.1:3032` (before). It checks all 29 selected routes using local demo personas and refuses remote hosts. Retired comparison routes are deliberately absent from the desk; the browser runner separately checks their 410/noindex responses.

## Before and after screenshots

All captures use the real page components in the disposable local apps, with the same synthetic dataset, local/test settings and payment-provider calls disabled. The browser sessions are fresh and headless; no saved personal browser profile or real account is used. Images are unedited viewport captures at 390×844 and 1440×1000 CSS pixels, with additional owner-reply evidence at the narrow/landscape sizes below. The full mobile homepage is additionally captured as a full-page image. WebKit results and captures live in the separate `screenshots/webkit/` directory.

| Screen | Mobile before → after | Desktop before → after |
| --- | --- | --- |
| Homepage | [Before](screenshots/before-home-390.png) → [After](screenshots/after-home-390.png) | [Before](screenshots/before-home-1440.png) → [After](screenshots/after-home-1440.png) |
| Creator and support form | [Before](screenshots/before-profile-390.png) → [After](screenshots/after-profile-390.png) | [Before](screenshots/before-profile-1440.png) → [After](screenshots/after-profile-1440.png) |
| Supporter messages and replies | [Before](screenshots/before-supporters-390.png) → [After](screenshots/after-supporters-390.png) | [Before](screenshots/before-supporters-1440.png) → [After](screenshots/after-supporters-1440.png) |
| Dashboard navigation | [Before](screenshots/before-dashboard-390.png) → [After](screenshots/after-dashboard-390.png) | [Before](screenshots/before-dashboard-1440.png) → [After](screenshots/after-dashboard-1440.png) |
| Editor actions | [Before](screenshots/before-settings-390.png) → [After](screenshots/after-settings-390.png) | [Before](screenshots/before-settings-1440.png) → [After](screenshots/after-settings-1440.png) |
| Setup actions | [Before](screenshots/before-setup-390.png) → [After](screenshots/after-setup-390.png) | [Before](screenshots/before-setup-1440.png) → [After](screenshots/after-setup-1440.png) |
| Owner controls | [Before](screenshots/before-owner-390.png) → [After](screenshots/after-owner-390.png) | [Before](screenshots/before-owner-1440.png) → [After](screenshots/after-owner-1440.png) |

Additional views: [complete mobile homepage](screenshots/after-home-full-390.png), [dedicated FAQs](screenshots/after-faq-390.png), [page-preview dialog](screenshots/after-preview-390.png).

Reproduce captures and browser assertions with the local review servers running:

```sh
npx --yes --package=playwright -- node scripts/mobile-review/capture.mjs
# Supplemental Windows WebKit engine coverage (not Safari/iOS):
npx --yes --package=playwright -- playwright install webkit
npx --yes --package=playwright -- node scripts/mobile-review/capture.mjs --webkit
# Recheck interactions/layout while preserving each existing capture's source revision:
npx --yes --package=playwright -- node scripts/mobile-review/capture.mjs --checks-only
```

Playwright is an optional temporary evidence runner, not an application dependency. The runner uses an installed Chrome/Edge on Windows or a Playwright-managed Chromium; `MOBILE_REVIEW_BROWSER` can select an executable. `--webkit` selects the Playwright-managed WebKit engine. It only allows browser requests to the two local review ports. Persona cookies in the fresh context are synthetic. [Chromium results](screenshots/browser-results.json) and [WebKit results](screenshots/webkit/browser-results.json) record the exact engine version, host platform, implementation/baseline revisions, viewport sizes, screenshots and assertions. A run is successful only when `completed` is true; partial runs are not passing evidence.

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

References: [WAI disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), [WAI tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), [WAI modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). These guide the interaction choices; this review is not a WCAG conformance certification. The upstream dashboard dependency fix from #151 is retained by the merge; the mobile diff does not change payment reconciliation.

Remaining manual checks: mobile Safari/iOS and real-device Android Chrome, throttled-network pending feedback, native Back/Forward history, additional empty/long-content combinations and physical-device safe areas. Owner like/reply/edit/delete mutations are now exercised through the actual local server actions, including persistence after reload and a landscape viewport. Browser assertions do not cover every interactive control on the site.

## Validation matrix

Target widths: 320, 360, 390, 430, 768, 1024 and 1440px. Check normal and long names, both badges, long URLs, multiline messages/replies, empty support, all payment methods, disabled payments, keyboard focus and menu dismissal.

The browser matrix now checks Home, the creator profile, Directory, all five dashboard screens, Login and all eight setup steps at 320, 360, 390, 430, 768, 1024 and 1440px (119 viewport/route combinations per engine). This expands the regression evidence for the shared `.wrap` gutter change beyond the original creator-page fixture. These CSS-viewport checks are not Safari or real-device certification.

Automated checks passed on Node 26.14.0 after merging upstream `1017ffa`: typography policy, TypeScript, the full Vitest suite (55 files / 1004 tests, `--maxWorkers=2`), and production build with `POSTGRES_URL=postgres://x:y@127.0.0.1:9/none`. The new regression test checks neutral copy on both FAQ surfaces and their JSON-LD, and keeps comparison links out of both footers. Main's retirement-response tests also remain in place.

The first four-worker test run hit the existing account-deletion test's 5-second timeout (1003 passed, one timed out). The entire suite passed when rerun with two workers before the build; the timeout was not raised and no unrelated test was changed. Deleted route types from the previous build were refreshed with `next typegen` before typecheck.

The browser runner checks all five phone destinations and their active markers, README arrow/Home/End navigation and preserved options, account Escape/focus return and Tab dismissal, phone menu dismissal/navigation/current state, preview focus containment/Escape return, invalid-field focus after preview Save, and support-field value preservation with PayPal/USDC amount updates. It never submits a payment. The separate 29-route HTTP smoke matrix passed for server rendering and demo-persona redirects; HTTP responses alone do not establish layout or interaction correctness.

## December 1 review response

Final checks use `e153705` (application fixes are in `ae6524a` and `2952e54`). Capture source revisions are retained per image rather than relabelled after the focus/menu fixes.

| Windows browser/engine | UI and layout assertions | Uncaught errors | Run status |
| --- | --- | --- | --- |
| Chrome 158.0.8127.37 | 153 passed | 0 | Passed |
| Playwright WebKit 27.2 | 153 passed | 24 | Not a clean pass: final error gate failed |

The supplemental WebKit run records repeated `Load failed` and access-control errors for Next's development-only `__nextjs_original-stack-frames` endpoint. These remain visible in its result file (`completed: false`); the run is not presented as error-free Safari coverage. All asserted navigation, focus, local owner mutations and layout scenarios completed, but the development-diagnostics errors and physical-device checks remain outstanding.

- **Current main and retired routes:** merged `1017ffa` into the PR without restoring the comparison pages deleted in #174. `/alternatives`, both former branded detail URLs and the retired article continue returning 410 with `X-Robots-Tag: noindex`. The review desk no longer offers those removed pages.
- **Neutral FAQ and footer:** the shared product FAQ uses main's neutral support-platform wording. The runner opens the first answer on Home and `/faq`, checks their JSON-LD and verifies the removal of comparison links. [Desktop FAQ](screenshots/after-neutral-faq-1440.png) · [Phone FAQ](screenshots/after-neutral-faq-390.png).
- **Actual owner interactions:** likes/unlikes and replies are saved through `support-actions.ts` into the local PGlite database, not mocked success responses. Reply creation, edit, cancellation and deletion run at 320×568, 360×780, 390×844, 430×932, 844×390 and 1440×1000. Each saved mutation is checked after a full page reload. Phone actions must be at least 44px tall and fit the viewport. [320px reply](screenshots/after-owner-reply-320x568.png) · [390px reply](screenshots/after-owner-reply-390x844.png) · [Landscape reply](screenshots/after-owner-reply-844x390.png) · [Desktop reply](screenshots/after-owner-reply-1440x1000.png).
- **Release notes and published evidence:** the existing Unreleased mobile-interface entry is retained, and owner before/after comparisons are added above.
- **WebKit defect found and fixed:** the first WebKit run failed Escape focus restoration because pointer-clicking Preview need not focus its button in WebKit. The preview now retains the actual invoking button and explicitly restores it on Back/Escape. Save keeps native invalid-field focus in the editor. [Failing pre-fix run](screenshots/webkit/focus-before-fix.json); the runner checks Escape, Back and invalid Save on both engines.
- **WebKit phone-menu defect found and fixed:** WebKit blurs the focused summary with a null related target on link mousedown. The menu used to close before mouseup, so the click landed on the page behind it and never navigated. Null-target blur no longer prematurely closes the menu; outside pointers, window blur, Tab to another element and Escape still close it. An isolated event trace reproduces the failed navigation [before](screenshots/webkit/menu-before-fix.json) and successful `/directory` navigation [after](screenshots/webkit/menu-after-fix.json). The full browser runner checks pointer navigation and keyboard/outside dismissal.
- **Still pending:** actual mobile Safari on iOS and Chrome on a physical Android device. No such device/session is connected to this Windows environment. Windows WebKit is supplementary engine coverage, not a substitute for those requested device results. The PR remains draft while these checks and design acceptance are outstanding.
