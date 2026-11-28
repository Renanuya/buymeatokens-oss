# Atatürk tribute

`/ataturk` now opens a dedicated, statically rendered memorial. Previously the protected username had no
dedicated route and showed the standard 404 page. The before images show the public `/ataturk` page on
28 November 2026; the after images show the local production build. Desktop is 1440px; mobile is 390px.

The page uses warm paper, charcoal and muted red, with a scoped Cormorant Garamond display face and the
site’s existing Inter body text. Public-domain photographs and Atatürk’s signature are hosted locally.
The six-stop timeline supports touch, arrow keys, Home/End and previous/next buttons. Reduced motion,
visible keyboard focus, image descriptions, a skip link and photographic credits are included.

## Desktop

| Before | After |
| --- | --- |
| ![The original 404 page on desktop](before-desktop.png) | ![The Atatürk tribute on desktop](after-desktop.png) |

## Mobile

| Before | After |
| --- | --- |
| ![The original 404 page on mobile](before-mobile.png) | ![The Atatürk tribute on mobile](after-mobile.png) |

## Validation

- `npm run typecheck` and `npm run check:typography`.
- `npm test`: 43 files, 866 tests passed.
- `POSTGRES_URL=postgres://x:y@127.0.0.1:9/none npm run build`: successful static `/ataturk` output.
- Chromium: no horizontal overflow at 320, 360, 375, 390, 430, 600, 700, 768, 820, 1024, 1280, 1440 and 1920px.
- All six timeline stops, wrapping arrow-key navigation, Home/End, button boundaries, mobile anchor links,
  credits disclosure and reduced-motion behaviour checked in the browser.
- Production page returns HTTP 200, hydrates correctly and loads all four images without browser errors.
- Canonical URL and page-specific Open Graph/Twitter metadata checked.

No database is needed to view the page. The build used an unreachable local database URL in accordance
with `AGENTS.md`; database-backed discovery pages log expected connection-refused warnings.

Asset provenance and historical references are in [the credits](../../../public/ataturk/CREDITS.md).
