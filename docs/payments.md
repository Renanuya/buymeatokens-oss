# Payments

There are four ways to support a creator. All of them pay the creator directly; buymeatokens never holds the money.
Provider and network fees still apply.

## Stripe

- The creator creates a **restricted key** (`rk_live_…` / `rk_test_…`) with only **Checkout Sessions: Write**.
  We reject publishable (`pk_`) and secret (`sk_`) keys.
- The key is stored encrypted with AES-256-GCM (`ENCRYPTION_KEY`) and is used only to create and read Checkout
  Sessions.
- **No webhooks.** We confirm payments by asking Stripe about pending sessions from three places: the thank-you
  page, the creator dashboard and the daily `/api/cron/reconcile` job.
- Test-mode payments show on the creator's own dashboard and badge while their key is a test key, and never mix
  with live ones.

## PayPal

- The creator enters their PayPal email (`users.paypal_email`). Supporters are sent to PayPal's classic
  "Buy Now" link (`cmd=_xclick`), so the money goes straight to the creator and no platform PayPal account is needed.
- The link carries a `notify_url`. PayPal posts an IPN to `/api/paypal/ipn`, and we post the message back with
  `_notify-validate`. A payment counts only if PayPal confirms it **and** the receiver email and USD amount match.
- Refunds and reversals arrive as IPNs too, and stop the payment from counting.
- PayPal considers this method legacy. If it's shut down, moving to the Orders API needs a platform PayPal account.

## iyzico

For creators in Türkiye, where Stripe and PayPal aren't available. The supporter pays on an iyzico page and the money goes to the creator's own iyzico merchant account.

- The creator enters their **API key and secret key** (`users.iyzico_key_enc`, one encrypted JSON value). iyzico has no
  restricted keys, so these can do everything the account can, including refunds. They are used only to create and read
  iyzico Links. Sandbox keys are refused. `IYZICO_BASE_URL` overrides the API host for local testing against the sandbox.
- Each support is one **single-use iyzico Link** (stock 1) priced in USD, created through the Link API with the
  donation id as its `conversationId`. iyzico collects the buyer's details on its own page, so none are passed
  through buymeatokens. The link token is kept in `donations.iyzico_link_token`.
- iyzico has no way back to this site, so there is **no thank-you page return**. We confirm payments by asking iyzico
  about pending links from the creator dashboard and the daily `/api/cron/reconcile` job. A support shows on the page
  within a day, or right away when the creator opens the dashboard.
- A link counts only when iyzico says it was **sold** and it is for exactly the donation's amount in **USD**. A link
  for another amount or currency never counts and is reported to the operator.
- Links don't expire, so a pending support older than 48 hours is settled by closing its link (`PASSIVE`), checking it
  once more so a payment made in between still counts, and only then marking the support expired. At most 25 links can
  wait to be paid per creator. A creator who removed their keys, or whose keys iyzico rejects, has old supports expired;
  other failures are retried until the support is two weeks old.

### Known limitations (iyzico)

- The creator's iyzico account must have iyzico Link and USD payments enabled, and iyzico may review a first link
  before it can be paid.
- Refunds made in iyzico aren't seen: the support stays counted.
- Removing the keys doesn't close links that are still waiting; the creator can close them in iyzico.

## USDC on Base (experimental)

- The creator enters a wallet address (`users.usdc_address`). The supporter pays with a browser wallet in one
  click, or sends USDC manually and pastes the transaction hash.
- The server reads the receipt from a Base RPC (`BASE_RPC_URL` is optional) and adds up the official USDC
  contract's `Transfer` logs to the creator's address. Only transfers from the last three days are accepted, and
  each transaction hash can be recorded once.
- Submitting a hash first writes a **payment record** (`usdc_payments`): creator, wallet address, network, expiry
  (three days, the same window as above), and a status of `sent`, `verifying`, `confirmed`, `failed` or `expired` (or `pending` for a record created before the transfer).
  Only one request at a time can move a record to `verifying`, so two requests never check the same record at the
  same moment. (The polling loop does check again after a `pending` result or an RPC error.) The unique
  `donations.tx_hash` is what prevents counting a transfer twice; a transaction that pays two creators' wallets can
  be counted for only one of them, whoever is confirmed first, as before; the other page's record is closed as
  `failed` (`claimed_elsewhere`) instead of showing as confirmed. An RPC error or a not-yet-mined
  transaction puts the record back to `sent`; the supporter can submit the same hash again, and the daily
  `/api/cron/reconcile` job re-checks open records too. A `verifying` record that nobody finished (the process died)
  is taken over after two minutes, and the process that lost it can no longer change it. A record that failed
  against an older wallet address is reopened when the same hash is submitted after the creator fixed the address.
  Records are per creator and hash, so submitting someone else's public hash on another creator's page can't block
  the payment on the right page. The background pass takes hashes the network has never seen last, then the least
  recently checked first, runs after the Stripe pass with about 20 seconds at most, and carries on past a record that
  throws. An amount too large for the `amount_cents` column is closed as `failed` (`too_large`). Failed and expired records, which hold a supporter's name and message, are deleted after 30 days;
  confirmed records are kept.

For PayPal, iyzico and USDC the amount that counts is what actually arrived, not what the supporter picked on the page:
payments under $1 aren't counted, and the token count is the amount divided by the creator's bundle price, rounded,
with a minimum of one bundle.

Creators can download their own confirmed support as a CSV from *Dashboard → Account*
(`/api/creators/<username>/payments.csv`). Anyone else asking for that file gets a 404.

### Known limitations

This is an MVP. These limitations are known and documented, and are tracked on the roadmap:

- **The sender isn't verified.** We don't ask for a wallet signature, so someone who finds another person's
  unrecorded transfer could claim it under their own name. A transaction hash alone must not be used as proof of
  identity or for perks such as supporter roles.
- **Upfront records are not connected to the support page yet.** `createUsdcPayment` (`src/lib/usdc-payments.ts`)
  creates a `pending` record with the expected amount and an expiry before any hash exists. The support page still
  calls `openUsdcPayment` after hash submission. Calling `createUsdcPayment` before the transfer and attaching the
  submitted hash to that same record remain follow-ups in [#17](https://github.com/Renanuya/buymeatokens-oss/issues/17).
  For a record created from a submitted hash, the expected amount isn't known up front: the
  record stores what the chain reports. An RPC error no longer loses the submission (see above), but re-checks run
  once a day plus whenever the supporter retries. If a payment doesn't show up, re-check the same hash; don't pay
  again.
- **Finality isn't tracked.** A successful receipt is treated as final. There is no later reconciliation for
  `safe` / `finalized` blocks or reorgs.
- **Wallet support is basic.** Automatic payment relies on `window.ethereum`. Mobile wallets and wallet error
  handling need a fuller flow.

The remaining work in #17 also includes a one-time wallet signature tied to the payment record, a written finality
policy, and better wallet UX. The library support for upfront records does not complete the issue.

References: [Circle USDC contract addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses),
[Base transaction finality](https://docs.base.org/base-chain/network-information/transaction-finality).
