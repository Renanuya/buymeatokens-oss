# What buymeatokens does

buymeatokens (Buy Me a Tokens) is a support platform for developers and makers. This is every part of it in one table. The pages linked from here explain how each part is built.

| Part | What it does |
|---|---|
| **Creator pages** | GitHub login and a three-step guided setup: page name, project link with live GitHub stats, and a payment method. Every page uses 1M AI tokens = $1, and supporters pick 5M, 10M or 25M or any amount. The description, "where the tokens go" with an optional thank-you note, a funding goal (one-time, or monthly and counted per UTC month) and socials are set on the dashboard's Page tab. Creators can reply to and like supporters' messages. |
| **Write with AI** | Optional: drafts the project description from the repository's README, or from the project name and link without one (Gemini or Groq free tiers, capped per creator and per day). |
| **Fill with your AI agent** | The creator copies a prompt, gives it to their own agent and pastes the answer back. It fills the guided setup, or the Page tab as unsaved changes, which they check and save. No AI provider or key of ours is involved. |
| **Stripe** | Checkout runs on the creator's own *restricted* key (Checkout Sessions: write only), stored encrypted with AES-256-GCM. No webhooks needed; pending sessions are reconciled. See [payments](payments.md#stripe). |
| **PayPal** | Classic "Buy Now" links straight to the creator, confirmed through verified IPN messages. See [payments](payments.md#paypal). |
| **USDC on Base** | **Inactive for now** because of legal uncertainty, with no confirmed date for turning it back on. Wallet-to-wallet payments verified from on-chain `Transfer` logs. *Experimental:* see [known limitations](payments.md#usdc-on-base-experimental). |
| **README badges** | `/api/badge/<username>` renders an SVG with the tokens raised, in five styles and seven themes, drawn from glyph outlines so it needs no web fonts. |
| **Creator emails** | One welcome and at most one setup reminder, sent by a minute worker with atomic delivery claims. After that, support emails that a creator can turn off. See [emails](emails.md). |
| **Fair pricing** | Free today, with no subscriptions. Pages created during early access keep lifetime free access. |
| **Creators' data** | Terms and privacy consent with versioning, a payment history CSV, one-click account deletion, and logs that redact anything shaped like a key. See [legal pages and creators' data](legal.md). |

What's new is in the [changelog](CHANGELOG.md), and what comes next is on the
[roadmap](https://buymeatokens.com/roadmap).
