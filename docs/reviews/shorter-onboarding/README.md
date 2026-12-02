# Shorter guided setup

The guided setup goes from eight steps to three: **Claim your page → Choose the project people will support → Choose
how you get paid**, then the summary. Creators stopped in the later, optional steps, and many skipped payments while
it was the second step, so the setup now asks only for what a page needs before it can take support.

- **Payments is the last step**, so the setup ends on the step that makes the page live. With a method connected the
  button reads **Finish**; with none, **Skip for now** still leads to the summary, where **Connect payments** stays the
  main button and the dashboard keeps its "Set up payments" banner.
- **The rest moves to Settings**, which already edits all of it (including Write with AI): the price keeps its
  default, and the description, token use and thank-you note, goal and links are added there.
- **The summary links to what is still empty.** Its chips read **Add to your page** and open the field in Settings
  (`#about`, `#token-use`, `#goal`, `#links`), or the project step if it was skipped.
- **Old step links keep working.** `/onboarding/price|description|tokens|goal|socials` resume the setup for creators
  who haven't finished it, and open the matching Settings section for everyone else.
- **Creators partway through keep their place** (one-time ledger migration `guided-setup-three-steps-v1`): anyone
  past the old project step resumes at payments, everyone else at the project step. Finished setups are untouched.
- The dashboard's setup bar has one segment per step, and its goal links open the goal section.

Unchanged: the claim step with its separate Terms and Privacy review (#195), the project picker (#203), the payment
forms (#201, #204) and the consent dialog for creators who still have to accept the current Terms.

## Validation

- `npm run typecheck`, `npm run check:typography` and `npm test` (56 files, 1,020 tests) pass.
- New tests cover the three-step walk-through, going back, old step links, the summary's missing details, the
  migration on a pre-change schema (applied twice) and a count saved under the old steps. Five mutations of the new
  code (migration threshold, ledger id, done rule, step order, old-link lookup) each make the suite fail.
- `POSTGRES_URL=postgres://x:y@127.0.0.1:9/none next build --webpack` passes (this checkout links `node_modules`,
  which Turbopack can't follow; CI runs the default build).
- A production build served locally against a seeded throwaway database, with the migration applied on top of rows
  written under the old schema: claim → project → PayPal → **Finish** and claim → **Skip** → **Skip for now** were
  clicked through at 1440×900 and 390×844 with no console errors, and the resume and old-link redirects were checked
  over HTTP.

## Screenshots

| Screen | Desktop (1440) | Mobile (390) |
| --- | --- | --- |
| Whole flow, before | [flow-before-1440.png](flow-before-1440.png) | [flow-before-390.png](flow-before-390.png) |
| Whole flow, after | [flow-after-1440.png](flow-after-1440.png) | [flow-after-390.png](flow-after-390.png) |
| Step 2, project | [2-project-after-1440.png](2-project-after-1440.png) | [2-project-after-390.png](2-project-after-390.png) |
| Step 3, payments, nothing connected | [3-payments-after-1440.png](3-payments-after-1440.png) | [3-payments-after-390.png](3-payments-after-390.png) |
| Step 3, payments, connected | [3-payments-connected-after-1440.png](3-payments-connected-after-1440.png) | [3-payments-connected-after-390.png](3-payments-connected-after-390.png) |
| Summary, not live yet | [4-done-ready-after-1440.png](4-done-ready-after-1440.png) | [4-done-ready-after-390.png](4-done-ready-after-390.png) |
| Dashboard setup bar | [Before](dashboard-unfinished-before-1440.png) / [After](dashboard-unfinished-after-1440.png) | [After](dashboard-unfinished-after-390.png) |

The claim step is unchanged and appears in both flow overviews.
