# Test sites for pull requests

Every pull request from a branch of this repository gets its own copy of the site, with its own database and made-up
creators. A comment on the pull request links it, and each push updates it. Try the change there before you merge:
merging deploys.

Open **Log in** and pick **Open sample dashboard** or **Try guided setup**, or enter one of the names from
[Seed all demo creators](../development.md#seed-all-demo-creators-from-the-command-line). Vercel's Deployment
Protection lets only the members of the Vercel team in.

## How it works

1. [`preview.yml`](../../.github/workflows/preview.yml) makes a [Neon](https://neon.com) branch named
   `preview/pr-<number>`, applies the schema and adds the demo data.
2. [`preview-deploy.yml`](../../.github/workflows/preview-deploy.yml) deploys the code to Vercel's Preview environment
   with that database, and writes the comment.
3. When the pull request closes, its database is deleted. One that was missed expires after four weeks. If a pull
   request stays open longer than that, the next push makes a new database.

The database stays the same between pushes, so what you changed on the test site is still there. To start over, close
and reopen the pull request.

## What can't happen there

- **No real data.** The live database is on Supabase. The Neon project holds only an empty main branch, and must stay
  that way: every test site is a copy of it. The seed writes to a local database, or to a `.neon.tech` one when
  `VERCEL_ENV` is `preview`.
- **No emails, Discord messages or crons.** None of their keys are set, and Vercel runs crons on production only.
- **No real payments.** PayPal links go to its sandbox, and a live Stripe key is refused. Paste an `rk_test_…` key to
  try a Stripe checkout. USDC is paused everywhere.
- **No login without GitHub on the live site.** It needs `VERCEL_ENV` to be `preview`, which Vercel sets itself.

GitHub login and `/admin` don't work on a test site: there is no GitHub app for its address, and a demo account is
never an admin.

## Who can use the secrets

- A pull request from a fork gets no test site. Its code never runs next to a secret, and Vercel never builds it.
  To try one, a maintainer reviews it first and pushes it to a branch here.
- `VERCEL_TOKEN` stays in the `production` environment, which only `main` can use. `preview-deploy.yml` always runs as it
  is on `main`, and only uploads the pull request's files.
- `NEON_API_KEY` is a repository secret, so a branch pushed to this repository can use it. A
  [project-scoped key](https://neon.com/docs/manage/api-keys) limits it to the project with the test databases.

## Setup

The Neon GitHub integration, or a maintainer, adds these under *Settings → Secrets and variables → Actions*:

| Name | Kind | Value |
|---|---|---|
| `NEON_API_KEY` | Secret | A Neon API key for the project with the test databases |
| `NEON_PROJECT_ID` | Variable | That project's id |

Don't connect that Neon project to the Vercel project: the integration sets `POSTGRES_URL` and others there, the names
production uses for Supabase. The workflows pass each test site its own database instead.
