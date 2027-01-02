# Architecture

buymeatokens is a single Next.js app backed by one Postgres database. It has no separate backend and no queue.
Payment providers talk to the creator's account directly; we only create checkouts and confirm what happened.

It's built with [Next.js 16](https://nextjs.org) (App Router), React 19, Tailwind CSS 4 and PostgreSQL (Supabase in
production) through [`postgres`](https://github.com/porsager/postgres). Tests use Vitest and [PGlite](https://pglite.dev).
Production runs on Vercel.

```mermaid
flowchart LR
  supporter([Supporter]) -->|creator page / README badge| app
  creator([Creator]) -->|GitHub login, dashboard| app

  subgraph vercel[Vercel]
    app[Next.js app<br/>pages, server actions, API routes]
  end

  app <-->|SQL| db[(Postgres<br/>Supabase)]
  app -->|OAuth| github[GitHub]
  app -->|Checkout with the creator's restricted key| stripe[Stripe]
  app -->|Buy Now link, IPN verification| paypal[PayPal]
  app -->|read receipts and Transfer logs| base[Base RPC]
  app -->|send| mail[Mailjet / Resend]
  app -->|repo stats, README| ghapi[GitHub API]
  app -->|"Write with AI" drafts| ai[Gemini / Groq]

  vcron[Vercel Cron<br/>daily] -->|04:00 UTC /api/cron/reconcile| app
  vcron -->|05:00 UTC /api/cron/readme-integrations| app
  pgcron[pg_cron + pg_net<br/>every minute] -->|/api/cron/emails| app
  db --- pgcron
```

## Principles

- **We never hold supporters' money.** Each payment rail pays the creator's own account. That keeps the platform
  out of fund custody, and it's why pooled payments are only a research item on the [roadmap](https://buymeatokens.com/roadmap).
- **Confirm, don't trust.** A payment counts only after we confirm it with the provider: Stripe sessions are
  re-read, PayPal IPNs are posted back for validation and USDC transfers are read from the chain.
- **Idempotent everything.** Duplicate webhooks, double clicks, retries and concurrent cold starts must not
  double-count support or send an email twice. Unique constraints and atomic claims do that work.
- **Flags over branches.** Risky behavior ships off and is turned on with an environment flag:
  `EMAIL_LIVE_ENABLED`, `EARLY_ACCESS_OPEN`.

## Code layout

```
src/
  app/
    page.tsx                 home page
    [username]/              public creator page, checkout action, thank-you page, link preview card
    onboarding/              guided setup, one step per route
    dashboard/               creator dashboard: overview, analytics, settings, articles, payments, account
    admin/                   overview, reports, articles, creators, payments, alerts, emails, README scan (ADMIN_GITHUB_IDS only)
    apply/, r/[code]/        where a page starts, and invite links
    leaderboard/             most-supported projects: all time, plus daily/weekly/monthly (opt-in)
    blog/, about/, roadmap/  marketing pages; posts live in the `blog_posts` table, creators' articles (blog/creators/) in `creator_articles`
    directory/               project directory: static listing (5 min) and dynamic, noindex search at directory/search
    terms/, privacy/, faq/   legal pages; the texts live in content/legal/en/*.md
    llms.txt/, sitemap.ts    search engine and AI assistant entry points
    draft-actions.ts         "Write with AI" for the project description (README, or saved project details without a repo)
    api/
      auth/                  GitHub OAuth and the development login
      alerts/[token]/        stream alerts feed (JSON), read with the creator's secret token
      avatar/[id]/           the creator's uploaded photo
      badge/[username]/      README badge (SVG)
      blog/publish/          publish a Markdown blog post and refresh the blog cache
      wall/[username]/       README supporter wall (SVG)
      creators/[username]/   the signed-in creator's payment history (CSV); page visit counting (visit/)
      csp-report/            collect browser reports of Content Security Policy violations
      discord/interactions/  handle clicks on the Discord role button
      discord/verify/        confirm the Discord account and start GitHub verification
      github/repos/          search the signed-in creator's GitHub repositories
      paypal/ipn/            PayPal payment notifications (validated with PayPal)
      cron/reconcile/        daily check of pending Stripe sessions
      cron/readme-integrations/  daily check for buymeatokens links in project READMEs
      cron/emails/           minute worker for creator emails
  components/                shared React components
  lib/                       domain logic, with no React; see below
public/widget.js             the website button creators embed on their sites (plain script, no dependencies)
content/blog/                the first blog posts, imported into the database once; new posts go in the table
content/legal/               Terms of Service and Privacy Policy
scripts/                     operator scripts (run with `npx tsx`; dry runs unless given --apply)
tests/                       Vitest suites, running on in-memory PGlite
```

Key modules in `src/lib`:

| Module | Responsibility |
|---|---|
| `db.ts` | Connection, the schema and its automatic application ([database.md](database.md)) |
| `session.ts` | Signed session cookie, and the list of sessions that were logged out (`ended_sessions`). The OAuth flow itself is in `src/app/api/auth/github/` |
| `github.ts`, `contributors.ts` | GitHub API: repo stats, the README brief for AI drafts, the Contributor badge |
| `crypto.ts` | AES-256-GCM encryption of creators' Stripe keys with `ENCRYPTION_KEY`, HMAC signing |
| `csp.ts` | Which scripts may run and where pages may connect, on trial. `src/proxy.ts` adds a nonce to pages rendered per request; `/api/csp-report` collects what browsers report ([ADR 0005](adr/0005-script-policy.md)) |
| `redact.ts` | `logError`, which blanks out anything shaped like a key before it reaches the logs |
| `stripe.ts`, `paypal.ts`, `usdc.ts`, `usdc-payments.ts` | The three payment rails and USDC payment records ([payments.md](payments.md)) |
| `donations.ts`, `reconcile.ts`, `checkout-limit.ts` | Recording support, confirming pending payments and limiting checkouts per address |
| `access.ts`, `billing.ts`, `access-copy.ts` | Admins and where a signed-in person belongs; the creator's plan (lifetime free or early access) and its wording |
| `users.ts`, `handle-redirect.ts` | Accounts; claiming a username, which also grants lifetime free access; changing it once per 90 days. For 10 days an old handle still leads to its creator (`username_redirects`): pages redirect temporarily, badges, walls and preview images are served as usual; then anyone can take it |
| `creator-emails.ts`, `email.ts`, `email-layout.ts`, `email-log.ts` | Email flow, providers and templates ([emails.md](emails.md)) |
| `creator-card.ts` | Text for the creator link preview card (`[username]/opengraph-image.tsx`) |
| `badge.ts`, `badge-font.ts`, `wall.ts` | Badge and supporter wall rendering. The glyph outlines are generated by `scripts/build-badge-font.mjs` |
| `setup.ts`, `profile.ts`, `socials.ts`, `validation.ts` | Guided setup, profile fields, reserved usernames |
| `directory.ts` | Opt-in project directory: fixed category and language lists, word-prefix full-text search on a partial GIN index, 24 per page up to page 20 |
| `look.ts` | A creator's own look (`users.look`): what may be stored, and the readable colours worked out from it for both themes |
| `leaderboard.ts` | The leaderboard query: opted-in (`users.leaderboard_opt_in`), not hiding their numbers (`users.hide_support_numbers`), listable (`indexableSql()` in `seo.ts`), live-mode creators ranked by tokens of confirmed live support over rolling 24h / 7d / 30d / all-time windows, top 50, one grouped query per period served by `donations_paid_at`. Pages revalidate every 5 minutes. It shows only what the creator's page already shows (name, avatar, tokens, supporter count), never dollars. It ranks recorded support, not verified popularity: payers are not verified, so self-support can't be prevented |
| `seo.ts` | Structured data and sitemap inputs |
| `blog.ts`, `blog-store.ts`, `blog-cache.ts` | Blog format, the `blog_posts` table, and the 5-minute cache the pages read, refreshed when a post is published |
| `articles.ts`, `article-rules.ts` | Articles by creators: drafts, the review queue at `/admin/articles`, and what is public. Only an admin can publish, and a published article goes back to a draft before it can be edited, so nothing unread is ever online. A published article is what gives the Writer badge |
| `page-creator.ts` | The creator in a page's address, read once per request |
| `i18n/` | The visitor's language and the translations ([languages.md](languages.md)) |
| `legal/`, `consent.ts` | Legal values and copy, Terms acceptance and its version ([legal.md](legal.md)) |
| `webhooks.ts`, `webhook-events.ts`, `webhook-url.ts`, `webhook-sign.ts`, `webhook-send.ts`, `webhook-delivery.ts` | Signed webhooks to creators' endpoints: enqueued by the confirming statement, SSRF-checked, sent by the minute worker ([webhooks.md](webhooks.md)) |
| `reports.ts`, `report-reasons.ts` | Reports about creator pages: saving them, 5 per address and clock hour, the operator alert, and the admins' queue at `/admin/reports`. Reports never change a page by themselves |
| `account-deletion.ts` | Self-service account deletion |
| `payment-history.ts`, `payment-export.ts` | Where each payment stands, for the Account page and the payment history CSV |
| `stream-alerts.ts` | Stream alert token (stored as a hash), the feed query and its cursor, the widget's URL options ([stream-alerts.md](stream-alerts.md)) |
| `ai-draft.ts` | Prompts, provider chain and daily caps for "Write with AI" |
| `page-visits.ts`, `visit-source.ts`, `visit-client.ts` | Page analytics without cookies: counting visits and support starts with a daily salted mark, where visits come from, and the Analytics tab's numbers. The browser sends only `{ kind: "view" \| "start", ref: <?ref= tag>, referrer: <referring host> }`, never a page path or query; the same `ref` and `referrer` ride along on support actions. The server checks the types, ignores other fields, and keeps just the source category and domain |

## Access and pricing rules

These rules are part of a public promise, so changes to them need an [ADR](adr/):

- While `EARLY_ACCESS_OPEN=true` (the default), claiming a username grants **lifetime free access**
  (`users.lifetime_free_granted_at`) to the first 1,000 creators (`EARLY_SUPPORTERS`). Nothing later removes it.
- Premium features (`hasPremium()` in `billing.ts`; today a page's own look) need lifetime free access. There is no way to
  pay for them yet. See [ADR 0004](adr/0004-premium-and-first-1000.md).
- There are no subscriptions today, so every creator is free and the support button is never paused. No
  price is decided, and the site shows none. Building a paid plan would need a payment provider for subscriptions and an ADR. A first version with Paddle
  existed until v0.1.0; see that tag if you need it.

## Deployment

- Production runs on Vercel and the database on Supabase. A merge to `main` deploys by itself
  once CI passes. See [maintainers/releasing.md](maintainers/releasing.md).
- Vercel Cron calls `/api/cron/reconcile` at 04:00 UTC and `/api/cron/readme-integrations` at 05:00 UTC
  every day. Both use `CRON_SECRET`.
- Supabase `pg_cron` + `pg_net` call `/api/cron/emails` every minute with `EMAIL_CRON_SECRET`. That secret lives in
  Supabase Vault, not in the cron command.
