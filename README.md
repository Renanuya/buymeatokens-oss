# buymeatokens

A support page and README badge for developers who build with AI. Payments go straight to your PayPal or Stripe, and we don't take a cut.

<p>
<a href="https://buymeatokens.com"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/creator-page-dark.webp"><img src=".github/assets/readme/creator-page-light.webp" width="100%" alt="A creator's page with their supporters, monthly goal and support card"></picture></a>
</p>

<a href="https://buymeatokens.com">Create your page</a> · <a href="docs/README.md">Docs</a> · <a href="https://buymeatokens.com/roadmap">Roadmap</a> · <a href="https://discord.gg/CbaChQphmW">Discord</a>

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
Report security problems [privately](.github/SECURITY.md).

The code is [AGPL-3.0](LICENSE). The name and logo are [not included](docs/TRADEMARKS.md).
