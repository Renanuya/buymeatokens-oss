# Creator emails

New creators get **one welcome** at their first GitHub login and **at most one reminder** an hour later. After that,
the only automatic emails to a creator are the **support email** when someone pays them, which they can turn off, and a
note about a project from someone else's account (below). The operator also gets **site alerts** about server errors and payment problems.

## The flow

- **Welcome:** sent right after registration.
- **Reminder, one hour later:** at send time, missing payment settings take priority. Otherwise, a creator who has
  a payment method but hasn't copied a README badge gets the badge reminder. Completing both steps cancels it.
- All reminder variants share **one delivery slot**, so connecting payments after a reminder never triggers
  another email. Demo accounts are excluded. If the GitHub email is missing at first, it's picked up on a
  later login.
- Accounts created before the flow existed are never enrolled automatically. The operator script
  `scripts/backfill-creator-reminders.ts` (a dry run by default, `--apply` to schedule) can give each of them
  **one** reminder for their missing step, at 10:00 in their own time zone (taken from their GitHub location),
  and never a welcome.

## Delivery guarantees

- The `creator_email_flows` and `creator_email_deliveries` tables (both RLS-protected) store enrollment and
  **atomic delivery claims**, so an email can't be sent twice even if workers overlap.
- Each tick processes up to five messages.
- `sent` means the provider accepted the message. It doesn't mean the message was delivered or read.
- Explicit rejections are retried every five minutes, up to three attempts. Ambiguous or network failures are
  marked `unknown` and **never retried automatically**, because a duplicate email is worse than a missing one.
- Mailjet `CustomID`s longer than 64 characters are hashed. The database claim, not the provider, prevents repeats.

## USDC pause notice

While `USDC_PAUSED` is on (`src/lib/usdc-status.ts`), the same worker tells every GitHub creator with a connected USDC
wallet, once, that USDC is inactive (`src/lib/usdc-pause-email.ts`, slot `usdc-paused-v1`, up to five per tick). The text
depends on whether another live payment method is connected. It uses the delivery claims above.

## Projects from someone else's account

A creator may add a repository that isn't in their own GitHub account. Nothing is blocked, but both sides are told, on
their dashboard and by email (`src/lib/repo-notices.ts`, table `repo_notices`):

- **The creator:** the repository belongs to someone else, with a link to change it. One email per repository.
- **The owner,** when they have an account here: who added it, and that support on that page goes to the creator. One email
  per creator, however many of the owner's repositories that creator adds.

Every name in a notice is a link: the repository and the accounts on GitHub, the creator's page, and the report form
(`/<page>#report` opens it).

The owner comes from GitHub right after the save, matched by GitHub id. When GitHub doesn't answer, the minute worker asks
again every ten minutes for a week. Emails wait five minutes, so a project picked by mistake can be changed first.

- **An owner without an account is never emailed.** They are told when they sign up, if the project is still there.
- **An organization** has no account to tell, so only the creator is. A public member of it gets no notice at all.
- Projects added before this shipped are not looked at.

## Articles waiting for review

When a creator sends an article for review, the minute worker tells the team (`src/lib/article-notices.ts`): an email to
every account in `ADMIN_GITHUB_IDS` that has an address, and a post per article from the site's bot (`DISCORD_BOT_TOKEN`) in the
forum `DISCORD_ARTICLES_FORUM_ID`. The bot needs *View Channel* and *Create Posts* there.

- Each admin gets at most one email every ten minutes, with everything sent since the last one. New posts are opened at
  most as often, one per article. An
  article waits a minute first, so one taken back right away tells nobody.
- An article that is sent again after changes is announced again.
- The Discord message names the author, not the title: nobody has read the article yet.
- Refused messages are tried three times: email after five minutes, Discord after an hour, so a missing permission can be
  fixed in between. Unclear outcomes are never repeated. Both are site alerts.
- Only with `EMAIL_LIVE_ENABLED=true`, so test sites and development post nothing.

## Support emails

`src/lib/support-emails.ts` tells a creator about every confirmed payment, whichever way it was paid.

- Each payment gets a row in `support_notifications`, claimed atomically before sending, so it's announced at most
  once. Rejections are retried like the setup emails (three attempts, five minutes apart); ambiguous outcomes never are.
- **At most one email per creator every ten minutes.** Payments that arrive in between go into the next email, which
  lists up to five supporters (name, amount, method, message) and counts the rest.
- Creators turn it off under *Dashboard → Account → Emails* (`users.support_emails`). Payments that arrive while it's
  off are marked `skipped`, so turning it back on never announces old support.
- Only payments confirmed after the feature shipped (ledger row `support-notifications-v1`) and within the last
  seven days are announced, so enabling live email after a pause doesn't mail old news.
- Refunded or reversed support that hasn't been announced yet is never announced. Test-mode payments are labelled
  and never added to live totals: a mixed batch is counted from its live payments, and the test ones are mentioned
  separately.
- Supporters type their name and message freely: both are escaped, and the name is cleaned to one short line before it
  goes into a subject.

Stripe payments are confirmed when the supporter returns to the thank-you page, when the creator opens the dashboard,
or by the daily reconcile cron, so a Stripe support email can lag behind the payment. PayPal (IPN) and USDC are
confirmed as they happen.

## Discord notifications

A creator can also get the same news in their own Discord channel. It is optional and off until they connect it.

**Setup.** In Discord: channel settings, Integrations, Webhooks, New Webhook, Copy Webhook URL. Paste it under
*Dashboard → Account → Discord*. We check its shape and ask Discord (a `GET`, which posts nothing) that it exists, then
store it encrypted (`users.discord_webhook_enc`). That check is a request to Discord from our address, and Discord bans
an address that makes too many bad ones, so a creator gets five checks per ten minutes. It is never sent back to the browser; the page shows only the last four
characters of its token. The URL is a credential: anyone who has it can post to that channel, so it is redacted from logs.

**What is posted.** One card per batch (one Discord Components V2 container, without an accent color),
listing up to five supporters and counting the rest. The title, the numbered supporters, a divider, a small line of
details and a link button to the creator's public page:

```
## New support on buymeatokens
──────────
1\. **Grace** bought 3M AI tokens
> Love the CLI!
-# <t:1764500000:f>          (Discord shows it in each reader's own time zone)
──────────
-# 1 supporter · 3M AI tokens in total
[View page]                  (a link button)
```

The test message has the same layout with one made-up supporter, headed *Test message from buymeatokens*. A missing
message, payment time or usable page address is left out of the card rather than failing it. A webhook made in channel
settings only reads components when the request asks for them, so cards go to `…?with_components=true` with the
`IS_COMPONENTS_V2` flag (`1 << 15`). If Discord refuses a card with a `400` (it posted nothing), the plain message
below is sent once instead, so a layout problem never costs a notification. Its answer decides what is recorded:
`[discord] card refused, sent as plain text` when it went out, `[discord] card refused, plain text not sent either`
(with its status) when it didn't, and then the payments are handled like any other failed message:

```
**New support on buymeatokens**
• **Grace** bought 3M AI tokens
> Love the CLI!
<https://buymeatokens.com/ada>
```

It follows what the public page shows of a supporter: the name (blank means "Someone"), the message and the tokens, in the
page's current mode, so a free test-card payment never reaches a live channel. While the page is in test mode, the
messages are marked "(test)". **No dollar amounts**: the page shows tokens only, and a Discord server is a wider audience
than the creator's inbox. Supporters' words are hostile input headed for someone's
community, so the name and message are cut to one short line, stripped of control, zero-width and bidi characters, have
mentions, links, invites and markdown made inert, and every request carries `allowed_mentions: { "parse": [] }` and
`flags: 4` (no link previews). A card's text stays under Discord's 4000 characters and 40 components, and the plain
message under 2000 characters.

**Delivery rules** (`src/lib/discord-notifications.ts`; the email design with its own claim table, `discord_notifications`,
so one channel can't block or repeat the other):

- One row per payment, claimed atomically before posting. At most one message per creator every ten minutes.
- Only support paid after the webhook was connected (and within seven days) is announced, so connecting never posts
  history. Replacing a connected URL (moving to another channel) keeps that time, so what was waiting goes to the new
  channel; disconnecting and connecting again starts from the new connection.
- Runs in the same minute worker, only when `EMAIL_LIVE_ENABLED=true`, as its own isolated job: up to five creators per
  tick, none started after 15 seconds, 5 second timeout per request.
- `204`: sent. `429`: nothing was posted; retried after the longer of Discord's `retry_after` and five minutes, three
  attempts at most.
- `401`, `403`, `404`: the webhook is gone. It is disconnected, waiting rows are skipped, an ops alert is recorded and
  Account shows "The webhook stopped working". If the creator replaced the URL while that request was in flight, the new
  one is kept and gets the payments on the next tick.
- `5xx`, a timeout or a network error: marked `unknown` and **never resent**, like email. A webhook post has no
  idempotency key, so a retry can post twice in someone's community, while a missed message costs little (the dashboard
  still lists the payment). Other `4xx` and any redirect: not posted, not retried.

**Safety.** The URL is validated when saved and again before every request: `https`, host exactly `discord.com`,
`discordapp.com`, `canary.discord.com` or `ptb.discord.com` (an exact list, never a suffix match; all four are requested as
`discord.com`), no port or credentials, path exactly `/api/webhooks/<id>/<token>`. Any query string or fragment is dropped.
Requests use `redirect: "manual"` and never follow a redirect.

**Privacy.** Names and messages go to the creator's Discord, a third party. Deleting the account removes the stored URL and
the delivery rows; it can't delete what was already posted in the channel.

## Site alerts (operators)

`src/lib/ops.ts` collects what a person should look at into `ops_events`:

- every uncaught server error, through `onRequestError` in `src/instrumentation.ts` (by route pattern, never the
  address);
- every `reportError(...)` call: payment problems (PayPal notifications that fail verification, don't match the
  support, are held by PayPal with a `pending_reason`, or arrive for support we can't find), Stripe and USDC check
  failures, and emails that weren't sent.

Occurrences are grouped by tag and error message, with ids and numbers taken out, so a thousand failures of one kind
are one row with a count. The minute worker mails new groups at once, repeats a group that keeps happening at most
once an hour, and sends at most one alert email every ten minutes. *Admin → Alerts* lists the last seven days in plain words
(`src/lib/alert-text.ts`: a new tag needs a line there, and a test says so). Rows
not seen for 30 days are deleted by the daily reconcile cron. Details are redacted like the logs: no stacks, no
secrets. Alerts go to `OPS_ALERT_TO`, or to `EMAIL_TEST_TO` when that's empty.

## Templates

Every email to a creator uses one shell (`renderMail` in `src/lib/email-layout.ts`): the content on a plain page and a
footer with the logo, the site's links, why the creator got the email and, where they can, how to turn it off. There is no
header bar and no card; Renan rejected both.

- The welcome, the two reminders, the USDC notice and the repository notices are short notes from Renan (`noteFromRenan`): text with links in it, at most one
  button and "Renan, Founder, buymeatokens", sent as "Renan from buymeatokens" from the usual address. They ask for
  replies, so `EMAIL_REPLY_TO` has to reach Renan. Renan approved the wording; don't add to it.
- The email about articles waiting for review goes to admins only: who sent what and when, and a link to the queue.
- The support email is a notification from buymeatokens: the amount, who sent it, their message and the payment details.

Site alerts, which only the operator gets, use a card layout (`renderEmail`). Both layouts use tables and inline styles
only: no web fonts, JavaScript or images other than the logo (`/images/logo.png` on the site), and a dark theme for clients that support
`prefers-color-scheme`.
Admins can preview every variant at *Admin → Emails → Templates* (computer/phone, light/dark, inbox line and plain text)
and see every email that was sent, refused or not confirmed at *Admin → Emails* (`src/lib/email-log.ts`).

## Configuration

| Variable | Purpose |
|---|---|
| `EMAIL_PROVIDER` | `mailjet` or `resend` |
| `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` / `RESEND_API_KEY` | provider credentials |
| `EMAIL_FROM`, `EMAIL_REPLY_TO` | a verified sender, and a mailbox someone actually reads |
| `EMAIL_LIVE_ENABLED` | must be exactly `true` for automatic sending; otherwise only `EMAIL_TEST_TO` can receive mail |
| `EMAIL_TEST_TO` | the inbox for test sends |
| `EMAIL_CRON_SECRET` | protects `/api/cron/emails` |
| `OPS_ALERT_TO` | where site alerts go; `EMAIL_TEST_TO` when empty |

In development, keep `EMAIL_LIVE_ENABLED=false`. Test sends only go to `EMAIL_TEST_TO`, never enroll existing
accounts and never use up live delivery slots. Each design version (`EMAIL_DESIGN` in `creator-emails.ts`) gets
its own one-time test slot; live slots never change with it.

To check a template in a real inbox, rendered for a real creator:

```bash
EMAIL_TEST_TO=you@example.com npx tsx scripts/send-welcome-test.ts <username> [welcome|payment|badge]           # dry run
EMAIL_TEST_TO=you@example.com npx tsx scripts/send-welcome-test.ts <username> [welcome|payment|badge] --apply   # sends
```

## Deliverability

- Mailjet open and click tracking is turned off per message: no tracking pixel and no redirect links, so the one
  link goes straight to the site.
- The sending domain needs SPF and DKIM for the provider, and a DMARC record (`p=none` is enough to start). If the
  domain also forwards mail, keep **one** SPF record that includes both.
- `EMAIL_REPLY_TO` should be on the same domain as `EMAIL_FROM` and reach a mailbox someone reads.

## Scheduler (operators)

Supabase `pg_cron` + `pg_net` POST to `/api/cron/emails` every minute. The same tick also runs bounded automatic
[signup README checks](readme-integrations.md#automatic-signup-checks), independently of email delivery.
Each tick runs the setup emails (up to five),
the support emails (up to ten creators), the Discord messages (up to five creators) and the site alerts, each on its own so one failing doesn't stop the others.
They share the function's 60 seconds: nothing is sent later than 40 seconds into the tick, and what doesn't fit waits for the next one.
The daily reconcile cron doesn't send email.

Pass the database explicitly for these commands (`PROD_POSTGRES_URL='postgres://…' npx tsx …`); the script prints
the host before it does anything, and without `--apply` it only shows the job's current state.

1. `configure-email-cron.ts --apply` creates `EMAIL_CRON_SECRET` if it's missing, stores it and the worker URL in
   Supabase Vault, and sets up the job **paused**. The URL is `--app-url` (default `https://buymeatokens.com`) plus
   `/api/cron/emails`.
2. Add the same secret to the production environment, set `EMAIL_LIVE_ENABLED=true` when you mean it, and deploy.
3. `configure-email-cron.ts --apply --activate` starts the job. Check `cron.job_run_details` and
   `net._http_response`. Running it with `--apply` but without `--activate` pauses it again. Setting
   `EMAIL_LIVE_ENABLED=false` and redeploying stops all automatic sends, including welcomes.

References: [Mailjet Send API](https://dev.mailjet.com/email/guides/send-api-v31/),
[Supabase scheduling](https://supabase.com/docs/guides/functions/schedule-functions),
[pg_net](https://supabase.com/docs/guides/database/extensions/pg_net).
