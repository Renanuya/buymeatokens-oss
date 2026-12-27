# buymeatokens

buymeatokens is a tip page for developers who pay for AI tools. A $5 tip shows up as 5M tokens, and the money lands in
your own PayPal or Stripe account. We don't take a cut.

<p>
<a href="https://buymeatokens.com"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-create-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-create-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-create-dark.webp"><img src=".github/assets/readme/button-create-light.webp" height="36" alt="Create your page"></picture></a>
<a href="docs/README.md"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-docs-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-docs-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-docs-dark.webp"><img src=".github/assets/readme/button-docs-light.webp" height="36" alt="Docs"></picture></a>
<a href="https://buymeatokens.com/roadmap"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-roadmap-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-roadmap-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-roadmap-dark.webp"><img src=".github/assets/readme/button-roadmap-light.webp" height="36" alt="Roadmap"></picture></a>
<a href="https://discord.gg/CbaChQphmW"><picture><source media="(max-width: 480px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/button-discord-phone-dark.webp"><source media="(max-width: 480px)" srcset=".github/assets/readme/button-discord-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-discord-dark.webp"><img src=".github/assets/readme/button-discord-light.webp" height="36" alt="Discord"></picture></a>
</p>

<p>
<a href="https://buymeatokens.com"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/support-card-dark.webp"><source media="(max-width: 600px)" srcset=".github/assets/readme/support-card-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/support-card-wide-dark.webp"><img src=".github/assets/readme/support-card-wide-light.webp" width="100%" alt="The card on a creator's page: supporters pick 5M, 10M or 25M AI tokens, leave a message and pay"></picture></a>
</p>

## Set up your page

Sign in at [buymeatokens.com](https://buymeatokens.com) with your GitHub account and choose a page name. For PayPal, all
we need is your PayPal email. Stripe takes a restricted key that you create in your Stripe dashboard. Both charge
their usual fees.

Then paste this into your project's README, with your page name in place of `you`:

```markdown
[![Buy me AI tokens](https://buymeatokens.com/api/badge/you)](https://buymeatokens.com/you)
```

This one is live and opens the page of Renan, who builds buymeatokens:

[![Buy me AI tokens](https://buymeatokens.com/api/badge/renanuya)](https://buymeatokens.com/renanuya)

## What it does

1M tokens is always $1. The tokens are only a way to count: supporters pay in dollars and you get dollars, which you can
spend on whichever AI tool you use. People can leave a message with their tip, and you can reply to it on your page.

If you're saving up for something, set a funding goal. It can start over every month. The README badge can show how close
you are, or how many supporters you have, and there are seven colours to pick from.

If you stream, there is a [browser source for OBS and Streamlabs](docs/stream-alerts.md) that shows an alert when a tip is
confirmed. You can also have each tip sent to your own server as a [signed webhook](docs/webhooks.md). The rest is in the
[feature list](docs/features.md).

## Run it locally

You need Node.js 26 and Docker.

```bash
git clone https://github.com/Renanuya/buymeatokens-oss.git
cd buymeatokens-oss
npm ci
docker compose up -d db
cp .env.example .env.local
```

Before the first start, `.env.local` needs [three random secrets](docs/development.md#2-create-envlocal). After that,
`npm run dev` starts the app at http://localhost:3000. It creates and alters tables when it first connects, so never point
it at a database you want to keep. The [development guide](docs/development.md) also covers test payments and logging in
without GitHub.

If you'd like to help, the [contributing guide](.github/CONTRIBUTING.md) explains how a change gets merged, and there is a
list of [good first issues](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue). Found a security
problem? Please [report it privately](.github/SECURITY.md) and don't open an issue.

## License

The code is under the [AGPL-3.0](LICENSE). The buymeatokens name and logo are [not part of that](docs/TRADEMARKS.md).
