# What buymeatokens does

buymeatokens (Buy Me a Tokens) is a support platform for developers and makers. This is every part of it in one table. The pages linked from here explain how each part is built.

| Part | What it does |
|---|---|
| **Creator pages** | GitHub login and a three-step guided setup: page name, project link with live GitHub stats, and a payment method. Every page uses 1M AI tokens = $1, and supporters pick 5M, 10M or 25M or any amount. The description, "where the tokens go" with an optional thank-you note, a funding goal (one-time, or monthly and counted per UTC month) and socials are set on the dashboard's Page tab. Creators can reply to and like supporters' messages. |
| **Write with AI** | Optional: drafts the project description from the repository's README, or from the project name and link without one (Gemini or Groq free tiers, capped per creator and per day). |
| **Fill with AI agent** | In the setup's project step and on the Page tab, a creator copies a prompt into the AI agent they already code with and pastes its answer back. The site reads the project, description, "where the tokens go" and links from it, shows each part, and saves the ones the creator keeps. The prompt names the page's project; without one the agent uses the repository it is opened in, or asks. Nothing is sent to a model by the site. |
| **Stripe** | Checkout runs on the creator's own *restricted* key (Checkout Sessions: write only), stored encrypted with AES-256-GCM. No webhooks needed; pending sessions are reconciled. See [payments](payments.md#stripe). |
| **PayPal** | Classic "Buy Now" links straight to the creator, confirmed through verified IPN messages. See [payments](payments.md#paypal). |
| **USDC on Base** | **Inactive for now** because of legal uncertainty, with no confirmed date for turning it back on. Wallet-to-wallet payments verified from on-chain `Transfer` logs. *Experimental:* see [known limitations](payments.md#usdc-on-base-experimental). |
| **README badges** | `/api/badge/<username>` renders an SVG with the tokens raised, in five styles and seven themes, drawn from glyph outlines so it needs no web fonts. |
| **Creator emails** | One welcome and at most one setup reminder, sent by a minute worker with atomic delivery claims. After that, support emails that a creator can turn off. See [emails](emails.md). |
| **Fair pricing** | Free today, with no subscriptions. Pages created during early access keep lifetime free access. |
| **Creators' data** | Terms and privacy consent with versioning, a payment history CSV, one-click account deletion, and logs that redact anything shaped like a key. See [legal pages and creators' data](legal.md). |

What's new is in the [changelog](CHANGELOG.md), and what comes next is on the
[roadmap](https://buymeatokens.com/roadmap).
