<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
  <img src=".github/assets/logo.svg" width="72" height="72" alt="buymeatokens logo">
</picture>

# buymeatokens

An open-source support page where people help pay for the AI tools behind a developer's project.

[Website](https://buymeatokens.com) · [Docs](docs/README.md) · [Discord](https://discord.gg/CbaChQphmW) · [Good first issues](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue)

[![CI](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml/badge.svg)](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-1c1c1e)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/creator-page-dark.png">
  <img src=".github/assets/creator-page.png" width="720" alt="A creator page with demo data: the project, a token goal, recent supporters and a card for giving support">
</picture>

</div>

## What it does

A developer signs in with GitHub, claims `buymeatokens.com/<username>` and connects their own Stripe or PayPal
account. Supporters pick an amount on that page, or get there from a badge in the project's README. Amounts are
counted in AI tokens, 1M for $1. What arrives is money, not credits at an AI provider.

Payments go straight to the developer. buymeatokens never holds the money and takes 0% commission. Payment
provider fees still apply. USDC on Base is built in but inactive for now.

[See everything it does](docs/features.md), or try the badge that supports this project:

[![Buy me AI tokens](https://buymeatokens.com/api/badge/renanuya?style=pill)](https://buymeatokens.com/renanuya)

## Run it locally

You need Node.js 26 and Docker.

```bash
git clone https://github.com/Renanuya/buymeatokens-oss.git
cd buymeatokens-oss
npm ci
docker compose up -d db
cp .env.example .env.local
```

Put three random secrets in `.env.local` ([one command makes them](docs/development.md#2-create-envlocal)), then
run `npm run dev` and open http://localhost:3000. Choose **Continue without GitHub** to log in.

> [!WARNING]
> Only point `POSTGRES_URL` at a local or throwaway database. The app changes the schema of the database it
> connects to. You never need production credentials to contribute.

[Local development](docs/development.md) covers test payments, demo data, the checks and common problems.

## Contribute

Small fixes can go straight to a pull request. Features need an issue labelled
[`status: accepted`](https://github.com/Renanuya/buymeatokens-oss/labels/status%3A%20accepted) first. Start with the
[contributing guide](.github/CONTRIBUTING.md) and a
[good first issue](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue). If you change
something people see, read the [design system](docs/design-system.md) too. AI coding agents should read
[AGENTS.md](AGENTS.md).

## Find your way

| You want to | Go to |
|---|---|
| Understand the code | [Architecture](docs/architecture.md) and the [docs index](docs/README.md) |
| See what's next | [Roadmap](https://buymeatokens.com/roadmap) and [project board](https://github.com/users/Renanuya/projects/7) |
| See what changed | [Changelog](docs/CHANGELOG.md) |
| Suggest an idea | [Discussions](https://github.com/Renanuya/buymeatokens-oss/discussions/categories/ideas) |
| Get help | [Support](.github/SUPPORT.md) |
| Report a security problem | [Security policy](.github/SECURITY.md). Please don't open a public issue. |

## License

The code is free software under the [GNU Affero General Public License v3.0](LICENSE). You can use, study, change
and self-host it. If you run a modified version as a network service, you have to publish your changes under the
same license.

The buymeatokens name and logo are not covered by the license. See [TRADEMARKS.md](docs/TRADEMARKS.md).
