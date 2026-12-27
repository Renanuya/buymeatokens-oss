<p>
<a href="https://buymeatokens.com"><picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset=".github/assets/readme/cover-mobile-dark.webp">
  <source media="(max-width: 600px)" srcset=".github/assets/readme/cover-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/cover-dark.webp">
  <img src=".github/assets/readme/cover-light.webp" width="1040" alt="buymeatokens: You ship the code. They cover the AI tokens. Next to it, the card supporters use to pick an amount and pay.">
</picture></a>
</p>

# buymeatokens

**A support page and README badge for developers who build with AI.** People who like your project pay for the AI
tools behind it. The money goes straight to your own PayPal or Stripe account, and we take 0%.

<p>
<a href="https://buymeatokens.com"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-create-dark.webp"><img src=".github/assets/readme/button-create-light.webp" height="40" alt="Create your page"></picture></a>
<a href="docs/README.md"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-docs-dark.webp"><img src=".github/assets/readme/button-docs-light.webp" height="40" alt="Docs"></picture></a>
<a href="https://buymeatokens.com/roadmap"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-roadmap-dark.webp"><img src=".github/assets/readme/button-roadmap-light.webp" height="40" alt="Roadmap"></picture></a>
<a href="https://discord.gg/CbaChQphmW"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme/button-discord-dark.webp"><img src=".github/assets/readme/button-discord-light.webp" height="40" alt="Discord"></picture></a>
</p>

## Get started

1. **Claim your page.** Sign in with GitHub at [buymeatokens.com](https://buymeatokens.com) and pick your link.
2. **Connect PayPal or Stripe.** Payment provider fees still apply.
3. **Add the badge to your README.** Replace `you` with your page name:

   ```markdown
   [![Buy me AI tokens](https://buymeatokens.com/api/badge/you)](https://buymeatokens.com/you)
   ```

It looks like this, and this one supports buymeatokens itself:

[![Buy me AI tokens](https://buymeatokens.com/api/badge/renanuya)](https://buymeatokens.com/renanuya)

## Features

- **Simple amounts:** support is counted in AI tokens, 1M for $1. You receive money, not provider credits.
- **Live badges:** five styles and seven colours that show your tokens, goal or supporters.
- **Goals:** set one target, or a new one every month.
- **Messages:** supporters leave a note, and you can like it and reply.
- **Stream alerts:** show new support in [OBS and Streamlabs](docs/stream-alerts.md).
- **Webhooks:** send signed events to [your own tools](docs/webhooks.md).

[See all features](docs/features.md)

## Development

You need Node.js 26 and Docker.

```bash
git clone https://github.com/Renanuya/buymeatokens-oss.git
cd buymeatokens-oss
npm ci
docker compose up -d db
cp .env.example .env.local
```

Add [three random secrets](docs/development.md#2-create-envlocal) to `.env.local`, run `npm run dev` and open
http://localhost:3000. Only use a local or throwaway database, because the app changes its schema. The
[development guide](docs/development.md) has the rest.

**Want to contribute?** Read the [contributing guide](.github/CONTRIBUTING.md) and pick a
[good first issue](https://github.com/Renanuya/buymeatokens-oss/labels/good%20first%20issue). Please report security problems
[privately](.github/SECURITY.md).

## License

[AGPL-3.0](LICENSE). The buymeatokens name and logo are [not included](docs/TRADEMARKS.md).
