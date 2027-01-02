// What an operator alert (ops.ts) means in plain words, for the admin's list. The tags stay as they are in the logs
// and the alert emails; a tag that isn't listed here is shown as it is.

export const ALERT_AREAS = { payments: "Payments", emails: "Emails", webhooks: "Discord and webhooks", site: "Site" } as const;
export type AlertArea = keyof typeof ALERT_AREAS;

export type AlertText = {
  area: AlertArea;
  title: string;
  /** What it means for people, and what to do about it. */
  help: string;
  /** Where in the admin area to look next. */
  link?: { href: string; label: string };
};

const PAYMENTS = { href: "/admin/payments", label: "See payments" };
const EMAILS = { href: "/admin/emails?state=failed", label: "See failed emails" };
const RETRIED = "Nothing is lost: it is tried again on the next run. Look into it if it keeps happening.";

/** By how the tag starts. The first match wins, so the longer tag of two goes first. */
const TEXTS: [prefix: string, text: AlertText][] = [
  ["[report] A page was reported", { area: "site", title: "A page was reported", help: "A visitor reported a creator page. It waits for your decision.", link: { href: "/admin/reports", label: "See reports" } }],
  ["[report]", { area: "site", title: "A report couldn't be saved", help: "A visitor tried to report a page and was asked to try again." }],

  ["[checkout]", { area: "payments", title: "A checkout couldn't be started", help: "The supporter was sent back to the creator's page without paying. The creator's Stripe key may no longer work." }],
  ["[thanks]", { area: "payments", title: "A payment couldn't be checked on the thank-you page", help: "Stripe didn't answer when the supporter came back. The payment is checked again later." }],
  ["[reconcile]", { area: "payments", title: "A Stripe payment couldn't be checked", help: `Stripe refused the check or didn't answer, for example because the creator's key was revoked. ${RETRIED}` }],
  ["[stripe refunds]", { area: "payments", title: "A Stripe payment couldn't be checked for refunds", help: `Stripe refused the check or gave an answer we couldn't use, for example a refund in another currency. The payment keeps counting. ${RETRIED}` }],
  ["[dashboard sync]", { area: "payments", title: "A creator's payments couldn't be refreshed", help: "Their dashboard opened without the newest payments. They are checked again on the next visit." }],
  ["[stripe key]", { area: "payments", title: "A Stripe key couldn't be checked", help: "A creator tried to connect Stripe, Stripe couldn't be reached, and they were asked to try again." }],
  ["[paypal ipn] verify", { area: "payments", title: "PayPal couldn't confirm a notification", help: "PayPal's check couldn't be reached. PayPal was asked to send the notification again." }],
  ["[paypal ipn] not verified", { area: "payments", title: "PayPal doesn't recognize a notification", help: "Someone may be sending fake payment notifications, or PayPal's own check failed. Nothing was counted." }],
  ["[paypal ipn] refund amount unreadable", { area: "payments", title: "A PayPal refund had no readable amount", help: "The whole payment was taken off the creator's total. Compare it with PayPal.", link: { href: "/admin/payments?state=reversed", label: "See reversed payments" } }],
  ["[paypal ipn] pending at PayPal", { area: "payments", title: "PayPal is holding a payment", help: "The supporter paid, but the money hasn't reached the creator yet, often because they have to accept it in PayPal. It is counted once PayPal completes it.", link: { href: "/admin/payments?state=pending&method=paypal", label: "See unfinished PayPal payments" } }],
  ["[paypal ipn] record", { area: "payments", title: "A PayPal payment couldn't be saved", help: "PayPal was asked to send it again. Check that it arrived.", link: PAYMENTS }],
  ["[paypal ipn]", { area: "payments", title: "A PayPal payment wasn't counted", help: "PayPal says money moved, but it doesn't match a support on the site. Compare the details below with PayPal.", link: PAYMENTS }],
  ["[usdc]", { area: "payments", title: "A USDC payment couldn't be checked", help: `The Base network didn't answer. ${RETRIED}` }],
  ["[cron] stripe refunds", { area: "payments", title: "Stripe refunds couldn't be checked", help: RETRIED }],
  ["[cron] usdc recheck", { area: "payments", title: "USDC payments couldn't be rechecked", help: RETRIED }],

  ["[email] support email", { area: "emails", title: "A \"you got support\" email wasn't sent", help: "The creator still sees the payment in their dashboard.", link: { href: "/admin/emails?kind=support", label: "See support emails" } }],
  ["[email] USDC pause", { area: "emails", title: "A USDC pause notice wasn't sent", help: "The email provider refused it.", link: EMAILS }],
  ["[email] repo notice", { area: "emails", title: "A notice about someone else's repository wasn't sent", help: "The email provider refused it. The person still sees the notice in their dashboard.", link: EMAILS }],
  ["[email] article notice", { area: "emails", title: "A notice about an article wasn't sent", help: "An article waits for review and an admin wasn't told by email.", link: { href: "/admin/articles", label: "See articles" } }],
  ["[email]", { area: "emails", title: "A creator email wasn't sent", help: "The email provider refused a welcome or a reminder.", link: EMAILS }],
  ["[creator-email] enroll", { area: "emails", title: "A new creator wasn't added to the welcome emails", help: "They get neither the welcome nor the reminder. Their account works normally.", link: EMAILS }],
  ["[creator-email] welcome", { area: "emails", title: "A welcome email wasn't sent right away", help: RETRIED, link: EMAILS }],
  ["[cron] creator emails", { area: "emails", title: "Welcome and reminder emails stopped for a moment", help: RETRIED, link: EMAILS }],
  ["[cron] USDC pause emails", { area: "emails", title: "USDC pause notices stopped for a moment", help: RETRIED, link: EMAILS }],
  ["[cron] repo notices", { area: "emails", title: "Notices about someone else's repository stopped for a moment", help: RETRIED, link: EMAILS }],
  ["[cron] article notices", { area: "emails", title: "Notices about articles to review stopped for a moment", help: RETRIED, link: { href: "/admin/articles", label: "See articles" } }],
  ["[cron] support emails", { area: "emails", title: "Support emails stopped for a moment", help: RETRIED, link: EMAILS }],
  ["[cron] alert emails", { area: "emails", title: "Alert emails to you stopped for a moment", help: RETRIED }],

  ["[discord roles]", { area: "webhooks", title: "A Discord role wasn't given", help: "Someone asked for the creator or contributor role and it failed. They can ask again." }],
  ["[discord reports]", { area: "webhooks", title: "A report from Discord didn't reach the moderators", help: "The member was asked to try again. Check that the tickets forum is private and that the bot can see it and create posts there." }],
  ["[discord] webhook stopped working", { area: "webhooks", title: "A creator's Discord channel stopped working", help: "Discord no longer accepts messages there. The creator has to connect it again." }],
  ["[discord] saved webhook", { area: "webhooks", title: "A saved Discord channel can't be read", help: "The stored address can't be decrypted. The creator has to connect it again." }],
  ["[discord] card refused, sent", { area: "webhooks", title: "A Discord message went out as plain text", help: "Discord refused the designed card, so the creator got the simple version." }],
  ["[discord] article notice", { area: "webhooks", title: "The team's Discord forum wasn't told about an article", help: "An article waits for review. If the message below says \"gone\", the bot can't see the forum or can't create posts in it.", link: { href: "/admin/articles", label: "See articles" } }],
  ["[discord]", { area: "webhooks", title: "A Discord message wasn't sent", help: "Discord refused a message to a creator's channel or couldn't be reached." }],
  ["[cron] discord", { area: "webhooks", title: "Discord messages stopped for a moment", help: RETRIED }],
  ["[webhook]", { area: "webhooks", title: "A creator's webhook was turned off", help: "Their server failed too many times in a row. It goes on again when the creator sends a test that works." }],
  ["[webhooks]", { area: "webhooks", title: "A creator couldn't change a webhook", help: "Adding, testing or removing a webhook failed on our side." }],
  ["[cron] webhooks", { area: "webhooks", title: "Webhook deliveries stopped for a moment", help: RETRIED }],

  ["[signup-source]", { area: "site", title: "Where a new account came from wasn't saved", help: "The account was made and works normally. Only the sign-up source is missing." }],
  ["[repo notice]", { area: "site", title: "A project's owner wasn't looked up", help: "The project was saved. If it belongs to someone else, they and the creator may not be told." }],
  ["[github oauth]", { area: "site", title: "Someone couldn't sign in with GitHub", help: "GitHub sign-in failed on the way back to the site. If it keeps happening, nobody can sign in." }],
  ["[logout]", { area: "site", title: "A logout wasn't saved", help: "That browser was logged out, but a copy of its login would still work until it expires." }],
  ["[readme badge]", { area: "site", title: "A badge couldn't be added to a README", help: "The creator was told that GitHub didn't accept the change." }],
  ["[cron] README checks", { area: "site", title: "README checks stopped for a moment", help: RETRIED, link: { href: "/admin/readme", label: "See the README scan" } }],
  ["[directory] repo language", { area: "site", title: "A project's language couldn't be saved", help: "Only the language filter of the directory is affected." }],
  ["[directory]", { area: "site", title: "The directory couldn't be loaded", help: "Visitors saw a message instead of the list." }],
  ["[leaderboard]", { area: "site", title: "The leaderboard couldn't be loaded", help: "Visitors saw a message instead of the list." }],
  ["[visit]", { area: "site", title: "A page visit wasn't counted", help: "The visitor noticed nothing. Only the creator's visitor numbers are affected." }],
  ["[csp]", { area: "site", title: "The script rule would have stopped something", help: "Nothing was blocked: the rule is on trial. If it is ours, allow it in src/lib/csp.ts before the rule is enforced. A visitor's browser extension can cause this too." }],
  ["[cron]", { area: "site", title: "A daily clean-up didn't run", help: "Old data stays a little longer. It runs again tomorrow." }],
];

export function alertText(tag: string): AlertText {
  const known = TEXTS.find(([prefix]) => tag.startsWith(prefix));
  if (known) return known[1];
  // "[server] GET /[username]": an error nobody caught, with the address it happened at.
  const server = /^\[server\] \S+ (.+)$/.exec(tag);
  if (server) return { area: "site", title: `Error on ${server[1]}`, help: "Someone got an error instead of this page. The technical message below says why." };
  return { area: "site", title: tag, help: "The technical message below says what went wrong." };
}
