# What buymeatokens does

buymeatokens (Buy Me a Tokens) is a support platform for developers and makers. This is every part of it in one table. The pages linked from here explain how each part is built.

| Part | What it does |
|---|---|
| **Creator pages** | GitHub login and a short guided setup: page name, project link with live GitHub stats, an optional step where the creator's own AI agent writes the page's text, and a payment method. Every page uses 1M AI tokens = $1, and supporters pick 5M, 10M or 25M, or the three amounts the creator chose instead, or any other amount. The description, "where the tokens go" with an optional thank-you note, a funding goal (one-time, or monthly and counted per UTC month) and socials are set on the dashboard's Page tab. Creators can reply to and like supporters' messages, hide how many supporters they have and how much they received, and give their page its own look: colours, fonts, cards and buttons (premium, free for early supporters). |
| **Write with AI** | Optional: drafts the project description from the repository's README, or from the project name and link without one (Gemini or Groq free tiers, capped per creator and per day). |
| **Fill with AI agent** | Once a page has a project, its creator can copy a prompt into the AI agent they already code with and paste its answer back: as a step of the setup between the project and payments, and from a button on the Page tab. The prompt names the page's project. The site reads the description, "where the tokens go" and links from the answer, shows each part as the page will show it, and saves the ones the creator does not leave out. Nothing is sent to a model by the site. |
| **Articles** | Creators write articles from their own experience in Markdown, under *Articles* in the dashboard, and the text is saved as a draft while they write. An admin reads each one and publishes it at `/blog/creators` or sends it back with a note. A creator with a published article has the *Writer* badge on their page, and their latest articles show there. |
| **Stripe** | Checkout runs on the creator's own *restricted* key (Checkout Sessions: write, Charges and Refunds: read), stored encrypted with AES-256-GCM. No webhooks needed; pending sessions are reconciled. See [payments](payments.md#stripe). |
| **PayPal** | Classic "Buy Now" links straight to the creator, confirmed through verified IPN messages. See [payments](payments.md#paypal). |
| **USDC on Base** | **Inactive for now** because of legal uncertainty, with no confirmed date for turning it back on. Wallet-to-wallet payments verified from on-chain `Transfer` logs. *Experimental:* see [known limitations](payments.md#usdc-on-base-experimental). |
| **README badges** | `/api/badge/<username>` renders an SVG with the tokens raised, in five styles and seven themes, drawn from glyph outlines so it needs no web fonts. |
| **Creator emails** | One welcome and at most one setup reminder, sent by a minute worker with atomic delivery claims. After that, support emails that a creator can turn off. See [emails](emails.md). |
| **Fair pricing** | Free today, with no subscriptions. The first 1,000 creators get lifetime free access, premium features included. |
| **Creators' data** | Terms and privacy consent with versioning, a payment history CSV, one-click account deletion, and logs that redact anything shaped like a key. See [legal pages and creators' data](legal.md). |

What's new is in the [changelog](CHANGELOG.md), and what comes next is on the
[roadmap](https://buymeatokens.com/roadmap).
