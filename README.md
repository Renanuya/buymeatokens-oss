# buymeatokens

Let people pay for the AI tools behind your open-source project.

[![Buy me AI tokens](https://buymeatokens.com/api/badge/renanuya)](https://buymeatokens.com/renanuya)

They click the badge in your README, pick an amount and pay you through PayPal or Stripe. We don't take a cut.

[Create your page](https://buymeatokens.com) · [Docs](docs/README.md) · [Roadmap](https://buymeatokens.com/roadmap) · [Discord](https://discord.gg/CbaChQphmW)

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
