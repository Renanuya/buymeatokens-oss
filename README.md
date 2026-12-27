<div align="center">

<p>
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/cover-mobile-dark.webp">
  <source media="(max-width: 600px)" srcset=".github/assets/readme/cover-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/cover-dark.webp">
  <img src=".github/assets/readme/cover-light.webp" width="1280" alt="buymeatokens. You ship the code. They cover the AI tokens. Support pages and README badges for developers who build with AI.">
</picture>
</p>

[![CI](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml/badge.svg)](https://github.com/Renanuya/buymeatokens-oss/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Renanuya/buymeatokens-oss?color=1c1c1e)](https://github.com/Renanuya/buymeatokens-oss/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-1c1c1e)](LICENSE)

[Website](https://buymeatokens.com) · [Docs](docs/README.md) · [Roadmap](https://buymeatokens.com/roadmap) · [Discord](https://discord.gg/CbaChQphmW)

</div>

An open-source support page for your project. People pick an amount, counted in AI tokens at 1M for $1, and the money
goes straight to your own Stripe or PayPal account. buymeatokens never holds it and takes 0% commission. Payment
provider fees still apply.

## How it works

<p>
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/steps-mobile-dark.webp">
  <source media="(max-width: 600px)" srcset=".github/assets/readme/steps-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/steps-dark.webp">
  <img src=".github/assets/readme/steps-light.webp" width="1280" alt="Three steps: 1. Claim your page at buymeatokens.com/yourname with GitHub. 2. Connect your Stripe or PayPal account. 3. Share your badge in your README.">
</picture>
</p>

## What you get

<p>
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/features-mobile-dark.webp">
  <source media="(max-width: 600px)" srcset=".github/assets/readme/features-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/features-dark.webp">
  <img src=".github/assets/readme/features-light.webp" width="1280" alt="README badges in five styles and seven themes, one-time or monthly funding goals, stream alerts for OBS and Streamlabs, and signed webhooks. All numbers are demo data.">
</picture>
</p>

There is also a supporter wall for your README and a website button that sets no cookies. Read more about
[every feature](docs/features.md), [stream alerts](docs/stream-alerts.md) and [webhooks](docs/webhooks.md).
USDC on Base is built in but inactive for now.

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
