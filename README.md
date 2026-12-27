<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
  <img src=".github/assets/logo.svg" width="72" height="72" alt="buymeatokens logo">
</picture>

# buymeatokens

**Let people help pay for the AI tools behind your project.**<br>
Open-source support pages and README badges for developers, with 0% commission.

[![CI](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml/badge.svg)](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Renanuya/buymeatokens-oss?color=1c1c1e)](https://github.com/Renanuya/buymeatokens-oss/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-1c1c1e)](LICENSE)

[Website](https://buymeatokens.com) · [Docs](docs/README.md) · [Roadmap](https://buymeatokens.com/roadmap) · [Discord](https://discord.gg/CbaChQphmW)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/creator-page-dark.png">
  <img src=".github/assets/creator-page.png" width="720" alt="A creator page with demo data: the project, a token goal, recent supporters and a card for giving support">
</picture>

</div>

## How it works

1. **Claim your page.** Sign in with GitHub and pick `buymeatokens.com/<username>`.
2. **Connect your account.** Use your own Stripe or PayPal.
3. **Share it.** Link to the page or put a badge in your README. Supporters pick an amount, counted in AI tokens:
   1M for $1.

You receive money, not credits at an AI provider. Payments go straight to you: buymeatokens never holds them and
takes no commission. Payment provider fees still apply.

## What you get

- **Creator page** with your project, a funding goal and messages from supporters
- **README badges** in five styles and seven themes, plus a supporter wall
- **Website button** that needs one script tag and sets no cookies
- **Stream alerts** for [OBS and Streamlabs](docs/stream-alerts.md)
- **Signed webhooks** for [your own integrations](docs/webhooks.md)

USDC on Base is built in but inactive for now. [See everything it does](docs/features.md).

## Add a badge

Replace `<username>` with your page name:

```markdown
[![Buy me AI tokens](https://buymeatokens.com/api/badge/<username>?style=pill)](https://buymeatokens.com/<username>)
```

This is the live badge that supports this project:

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

- **Small fixes** can go straight to a pull request.
- **Features** need an issue labelled [`status: accepted`](https://github.com/Renanuya/buymeatokens-oss/labels/status%3A%20accepted) first.
- **New here?** Read the [contributing guide](.github/CONTRIBUTING.md) and pick a
  [good first issue](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue).
- **Changing something people see?** Read the [design system](docs/design-system.md).
- **Using an AI coding agent?** Point it at [AGENTS.md](AGENTS.md).

## Find your way

| You want to | Go to |
|---|---|
| Understand the code | [Architecture](docs/architecture.md) and the [docs index](docs/README.md) |
| See what's next | [Roadmap](https://buymeatokens.com/roadmap) and [project board](https://github.com/users/Renanuya/projects/7) |
| See what changed | [Changelog](docs/CHANGELOG.md) |
| Suggest an idea | [Discussions](https://github.com/Renanuya/buymeatokens-oss/discussions/categories/ideas) |
| Get help | [Support](.github/SUPPORT.md) or [Discord](https://discord.gg/CbaChQphmW) |
| Report a security problem | [Security policy](.github/SECURITY.md). Please don't open a public issue. |

## License

The code is free software under the [GNU Affero General Public License v3.0](LICENSE). You can use, study, change
and self-host it. If you run a modified version as a network service, you have to publish your changes under the
same license.

The buymeatokens name and logo are not covered by the license. See [TRADEMARKS.md](docs/TRADEMARKS.md).
