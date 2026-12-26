# Add AI usage transparency, project milestones and a funding goal

Lets creators tell supporters how the project is going and what they spend on AI. Everything is private until the
creator publishes it.

## What changes

- **Dashboard → AI usage:** monthly budget and funding goal, expense records with an optional private invoice.
- **Dashboard → Milestones:** create, edit, reorder, delete, post updates, and set a dollar funding goal.
- **Creator page:** funding progress, milestones, AI usage and recent updates, each only when published.

The payment flow and the token goal are unchanged. Amounts raised are summed from `donations` on read.

## For review

- `src/lib/db.ts` adds tables only (additive, idempotent, RLS on). Per docs/database.md this needs a maintainer's
  review and its own deploy; I can split it into a separate PR.
- Publishing a funding goal or a monthly goal shows **dollar** totals on the public page. Until now the page showed
  tokens only, so it is opt-in. Please say if you'd rather not have this.
- Booleans are passed to SQL as `?::int = 1`: postgres.js turns the string "true" into false for boolean
  parameters, and PGlite doesn't reproduce it.

## Known limitations

- All records are self-reported. There is no review step or provider API, so the other two statuses are never set.
- Invoices and covers are stored in the database, like avatars.
- Count caps (500 records, 50 milestones) but no request rate limiting.
- The page editor preview doesn't show the new sections. Updates can be deleted, not edited.
- The privacy policy should probably mention uploaded invoices.

## Checks

- `typecheck`, `lint` (0 errors), `check:ui`, `check:typography` pass.
- Tests: 1868 passed, 2 failed in `roadmap.test.ts` because my copy had no `.github/labels.json`.
- Run on Node 22 (the project asks for 26). The production build was checked with local fonts, as Google Fonts was
  unreachable.
- No new environment variables. The schema applies itself on deploy.

## Screenshots

In `docs/reviews/creator-transparency/`.

I used Claude for help with this PR.
