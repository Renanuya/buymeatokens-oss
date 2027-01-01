# Buy Me a Tokens

A support page and README badge for developers who build with AI. Payments go straight to your PayPal or Stripe, and we don't take a cut.

<p>
<a href="https://buymeatokens.com"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/creator-page-dark.webp"><img src=".github/assets/readme/creator-page-light.webp" width="100%" alt="A creator's page with their supporters, monthly goal and support card"></picture></a>
</p>

<p>
<a href="https://buymeatokens.com"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-create-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-create-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-create-dark.webp"><img src=".github/assets/readme/button-create-light.webp" height="36" alt="Create your page"></picture></a>
<a href="docs/README.md"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-docs-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-docs-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-docs-dark.webp"><img src=".github/assets/readme/button-docs-light.webp" height="36" alt="Docs"></picture></a>
<a href="https://buymeatokens.com/roadmap"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-roadmap-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-roadmap-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-roadmap-dark.webp"><img src=".github/assets/readme/button-roadmap-light.webp" height="36" alt="Roadmap"></picture></a>
<a href="https://discord.gg/CbaChQphmW"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-discord-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-discord-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-discord-dark.webp"><img src=".github/assets/readme/button-discord-light.webp" height="36" alt="Discord"></picture></a>
</p>

> [!NOTE]
> **Update, December 2026:** new logo, dark theme, guided setup and a new dashboard. [Watch the video](https://youtu.be/xzsFuAPRBLM)
> or read the [changelog](docs/CHANGELOG.md). Thank you to everyone who helped.

## Add it to your README

Create a page at [buymeatokens.com](https://buymeatokens.com), then paste this and change `you` to your page name:

```markdown
[![Buy me AI tokens](https://buymeatokens.com/api/badge/you)](https://buymeatokens.com/you)
```

## What you get

- A page with a tip button, messages you can reply to, and a one-time or monthly goal
- Five badge styles in seven colours
- Tip alerts for [OBS and Streamlabs](docs/stream-alerts.md)
- [Signed webhooks](docs/webhooks.md) for your own tools

1M tokens is always $1. You receive dollars, minus PayPal's or Stripe's fee. See [all features](docs/features.md).

## Run it locally

You need Node.js 26 and Docker.

```bash
git clone https://github.com/Renanuya/buymeatokens-oss.git
cd buymeatokens-oss
npm ci
docker compose up -d db
cp .env.example .env.local   # then add three random secrets
npm run dev
```

The [development guide](docs/development.md) shows how to make the secrets and log in without GitHub. Use a throwaway
database, because the app changes its tables.

## Contributing

Start with the [contributing guide](.github/CONTRIBUTING.md) or a [good first issue](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue).
Is something wrong in your language? [Fix a translation](docs/translations.md), no coding needed.
Report security problems [privately](.github/SECURITY.md).

The code is [AGPL-3.0](LICENSE). The name and logo are [not included](docs/TRADEMARKS.md).
