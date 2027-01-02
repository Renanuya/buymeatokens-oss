# Changelog

Notable changes to buymeatokens are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
The hosted service deploys continuously from `main`. Versions mark milestones, as described in
[docs/maintainers/releasing.md](maintainers/releasing.md).

## [Unreleased]

**[Watch the update video](https://youtu.be/xzsFuAPRBLM)** to see what has changed on the site since December 5, 2026. It
also covers changes listed under 0.2.0.

Thank you Varp0s, Barış, Sayak, Gustavo, Jay, meisam.06, Berk and neom4627 for your help. Each of you has a cursor in the
video. Many updates happened in the background and are not in it. If you worked on one of them and your name is not here,
this thank you is for you too.

### Added

- **Report something on Discord.** Members of the community server can right-click a message or a member, open *Apps* and
  choose *Report message* or *Report user*. The report opens a post in the moderators' private forum.
- **Your own support amounts.** Under *Page → Support amounts* creators choose the three amounts supporters see first, from $1
  to $500. Pages keep $5, $10 and $25 until then, and supporters can still type any other amount.
- **Articles save themselves.** What a creator writes is kept as a draft a few seconds after they type, and when they leave
  the page. If saving fails, the editor says so and asks before they leave.
- **Anyone can correct a translation.** There is a form for it on GitHub, and a guide for changing a text in the browser without
  knowing how to code ([translations.md](translations.md)).
- **The homepage in the visitor's language.** It now has an address per language (`/de`, `/es`, `/fr`, `/pt`, `/tr`), all
  prerendered. `/` stays English and sends visitors whose browser or own pick asks for another one there, so search
  engines still find it as it was. Blog cards and legal texts stay in English ([languages.md](languages.md)).
- **Creators' pages in the visitor's language.** A creator's page, its support card and the thank-you page open in German,
  Spanish, French, Portuguese or Turkish when the visitor's browser asks for it, and in English otherwise. A picker in the
  footer changes it by hand. What people write and the legal texts stay as they are ([languages.md](languages.md)).
- **A Reddit link among the share links.** The *Share links* card in Analytics has a ready link for Reddit
  ([#469](https://github.com/Renanuya/buymeatokens-oss/issues/469)).
- **Where new accounts come from.** When someone makes an account, the site that sent them or the link's `?ref=` tag is
  saved with it, so we can tell which places bring creators. Admins see it in the creators export, and the
  [privacy policy](https://buymeatokens.com/privacy) describes it.
- **A script policy, on trial.** Pages now tell browsers which scripts, connections and form targets are ours. For now
  browsers only report what doesn't fit and block nothing; admins see the reports under *Alerts*
  ([#460](https://github.com/Renanuya/buymeatokens-oss/issues/460), [ADR 0005](adr/0005-script-policy.md)).
- **Your own look for your page.** Under *Page → Look* creators can style their page part by part: colours or a gradient,
  fonts, the photo's shape, the cards' corners, borders and shadows, and the buttons. They see it on the page while picking
  and can go back to the default at any time. Sizes stay the same, and colours are fitted to the light and the dark theme so
  text stays readable. Colours are picked in the site's own panel: ready colours, sliders and the colour code. It is a premium feature, free for early supporters. An admin can switch a look off without taking the
  page offline ([#543](https://github.com/Renanuya/buymeatokens-oss/issues/543)).
- **Early supporters are the first 1,000 creators.** They keep lifetime free access to everything, premium features included.
  Until now this had no number. Nobody who has it loses it, and the site no longer names a planned price
  ([ADR 0004](adr/0004-premium-and-first-1000.md)).
- **Articles by creators and a Writer badge.** Creators can write about what they learned under *Articles* in their
  dashboard. We read every article before it goes online at `/blog/creators`, and publish it or send it back with a note.
  A creator with a published article gets the *Writer* badge, and their articles show on their page
  ([#529](https://github.com/Renanuya/buymeatokens-oss/issues/529)).
- **The team hears about articles waiting for review.** Admins get an email, and each article gets its own post in the team's Discord forum.
- **A test site for every pull request.** A pull request from a branch of this repository gets its own copy of the site,
  with its own database and made-up creators, linked in a comment. It can't send emails or take real payments, and its
  database is deleted when the pull request closes ([previews.md](maintainers/previews.md)).
- **A notice when a project is someone else's.** A creator can still add a repository that isn't in their GitHub account,
  but both sides are told on their dashboard and by email: the creator, and the repository's owner if they have an account
  here ([#154](https://github.com/Renanuya/buymeatokens-oss/issues/154)).
- **Hide your support numbers.** A switch under *Page → Support numbers* takes the supporter count and every token amount
  off the creator page, its link preview, the README badge and the supporter wall. The token goal is hidden from
  visitors too, and the creator leaves the leaderboard. Supporters' names and messages stay, and the creator still sees
  the totals beside the switch. The numbers show by default ([#508](https://github.com/Renanuya/buymeatokens-oss/issues/508)).
- **An admin area to run the site from.** `/admin` opens on the numbers: support over 7 days, 30 days or 12
  months against the period before, with payments, new accounts and visitors, then what needs a look, the top creators and
  the latest payments. *Creators* is a sortable table with each one's status, payment methods, support per week and
  visitors; a creator opens beside it, and picked creators can be exported, checked for the README badge or hidden
  together. The CSV has no email addresses. *Payments* is a table of every creator's payments, filtered by creator,
  status, method and test mode. *Alerts* says in plain words what went wrong, by area, with the technical message beside it.
  *Emails* lists every email sent to creators with whether it arrived at the provider, and has the templates on their own tab.
- **Hide a page.** An admin can take a creator's page offline with a reason and put it back at any time. A hidden page is
  not found, takes no new payments, and leaves the directory, leaderboard, sitemap, badge and supporter wall. Its address
  stays taken, a payment already under way is still recorded, and the creator sees a notice in their dashboard.
- **Remove what a supporter wrote.** An admin can clear the name and message on a payment when the supporter asks, as the
  Privacy Policy promises. The payment itself stays. Hiding, restoring and removing are all recorded with who and when.
- **Report a page.** Every creator page has a *Report* button beside the name. A visitor picks a reason, can add
  details and an email address, and needs no account. Admins read reports at `/admin/reports`, filter them by reason, hide the page, resolve or
  dismiss with a note, and get an email alert when one comes in. The creator isn't told, and no number of reports
  changes a page by itself. What a reporter typed is deleted 90 days after the report is closed (part of
  [#247](https://github.com/Renanuya/buymeatokens-oss/issues/247)).
- **Fill with AI agent.** After the project is chosen, the guided setup has a new step before payments: it gives a
  prompt to copy into the AI agent you already code with (Claude Code, Cursor, Codex) and a box for its answer. The site
  reads the description, "where the tokens go" and links from the answer, shows each part as the page will show it
  with a button to leave it out, and saves the rest through the same checks as typed values. The prompt always names the project you chose, and an answer about
  another repository is flagged. It has the agent study the repository first, then introduce the project to someone
  deciding whether to support it: what it is, what a person does with it and what sets it apart, in three paragraphs
  of facts it found, with no status updates or internals and in plain wording without filler phrases. The step can be skipped, and is passed over when no project was chosen. The
  Page tab has the same thing behind a *Fill with AI agent* button once the page has a project. The site sends nothing
  to a model for this and needs no key.
- **Find a creator in the admin area.** Registrations can be searched by name, GitHub login or page address (a pasted
  link works too), narrowed to creators who are missing a page, a project, a payment method or a README badge, with a
  count next to each, and sorted by date or badge copies. Paging keeps the search and stays at the list. Emails aren't
  searched, so none ends up in an address or a request log ([#163](https://github.com/Renanuya/buymeatokens-oss/issues/163)).
- **Payment history shows where each payment stands.** The Account page lists the latest payments as settled, partially
  refunded or reversed. Payments we never got a final answer on are listed apart as unresolved, and pending ones are
  counted. The CSV gets `status` and `refunded_amount` columns at the end and keeps reversed payments. Its `amount` is
  again what the supporter sent, as its note says, so for what a creator kept, subtract the refunded amounts and leave
  out the reversed payments. *Recent support* says how much of a payment was refunded
  ([#253](https://github.com/Renanuya/buymeatokens-oss/issues/253)).

- **Refunds made in Stripe come off the totals.** A refunded card payment now counts for what is left, or not at all, as
  PayPal payments already did. The restricted key needs one more permission for it, *Charges and Refunds: Read*. Keys
  without it keep working, and the Payments page says how to add it to the key you have
  ([#253](https://github.com/Renanuya/buymeatokens-oss/issues/253)).

### Changed

- **Project names are up to 30 characters,** down from 80, and get two lines on a creator's page, so a name is no longer cut
  on most phones. Longer names saved before stay as they are until the creator edits their project
  ([#490](https://github.com/Renanuya/buymeatokens-oss/issues/490)).
- **A fuller guide to funding an open source project.** The blog post now names four grants with amounts and who can apply,
  helps you pick by the kind of project, and has texts to copy for a README and for a company. Five related posts link to it.
- **Stream alerts moved to the Account tab,** under *Notifications*. Both columns of the Overview now end at the same height.
- **Everything takes its look from the design system.** Text sizes, corners, shadows, icons, buttons, fields, menus, badges
  and notices that were written by hand now use the shared parts and steps ([design-system.md](design-system.md)), on every
  screen, the blog included, and in the emails, the website button, the supporter wall and link previews. Icons are 12, 16
  or 20px and long text has its own colour. Most things move by a few pixels at most. `npm run check:ui` now also sees icon
  sizes, faded colours, off-scale sizes and CSS files, and has no leftovers to look past.
- **The Edit chip no longer covers a creator's name on phones** when it has dots or accents on its capitals.
- **The logo is the token coin.** The coin from the homepage headline replaces the `</>` mark on the site, the site icon,
  the website button, link previews and emails. README badges and the supporter wall have a flat version of it, and badges
  already in a README change by themselves. It is drawn in one place, `src/lib/coin.ts`; `npm run logo` writes the files
  that need a copy, and emails load the site's own logo file.
- **Emails and link previews use the site's colours.** The cream background and lines are gone, and the dark version of the
  emails matches the site's dark theme. The supporter wall's grays come from the same place.
- **New emails to creators.** The welcome, the payment and badge reminders and the USDC notice are short notes from "Renan
  from buymeatokens". The support email shows the amount first, then the message and the payment details. All of them end
  with a footer: the logo, the site's links and why the creator got the email.
- **The homepage's coin is its loading screen.** On a first visit the coin from the headline is tossed while the page
  loads, and the last toss lands on its place in "They cover the AI tokens." It replaces the logo and progress bar, so
  everyone sees it once more. It stays hidden for people who asked for less motion.
- **The coin's rare side is a hologram, and so are the words beside it.** Once a toss lands on the BMT side, "AI tokens."
  takes on the coin's shimmering colours, and the coin can be tossed again once they have changed. The coin no longer
  changes colour the moment it lands on that side.
- **A page without support invites people** instead of telling every visitor "No supporters yet"
  ([#507](https://github.com/Renanuya/buymeatokens-oss/issues/507)).
- **Shorter lists in the admin area.** Alerts show ten a page. The README scan lists 25 repositories a page and says how long ago
  each was checked, with the exact time on hover. A creator's admin page says when their welcome email failed
  ([#163](https://github.com/Renanuya/buymeatokens-oss/issues/163), [#373](https://github.com/Renanuya/buymeatokens-oss/issues/373)).
- **Discord notifications are cards.** Support and the test message are posted as one Components V2 card: a title,
  numbered supporters with their message and payment time, a divider, a line of details and a *View page* button.
  Missing details are left out rather than failing the message, and if Discord refuses a card the old plain message is
  sent instead ([#142](https://github.com/Renanuya/buymeatokens-oss/issues/142)).

### Fixed

- **PayPal payments survive a changed address.** A payment started before a creator changed their PayPal address is now
  counted when PayPal confirms it.
- **LinkedIn links from every country are accepted.** Country and mobile addresses such as `de.linkedin.com`, and links to
  a part of a profile, are saved as the plain profile link
  ([#465](https://github.com/Renanuya/buymeatokens-oss/issues/465)).
- **Edit buttons in the page editor sit on their part on phones.** Every part now shows its outline on touch screens, so
  the button no longer floats above the name or hangs over the token goal's card
  ([#547](https://github.com/Renanuya/buymeatokens-oss/issues/547)).
- **An uploaded photo shows in the link preview.** The picture X, LinkedIn, Discord and Slack show for a creator's page had
  their initials instead ([#485](https://github.com/Renanuya/buymeatokens-oss/issues/485)).
- **One period after a name that ends in one.** "Ali U." no longer shows as "Ali U.." on the creator page and in the
  dashboard's greeting, and names ending in "!", "?" or "…" get none
  ([#484](https://github.com/Renanuya/buymeatokens-oss/issues/484)).
- Picking anything in *Look*, such as a square or round photo, no longer moves and narrows the page being edited. A new photo
  is now placed in the shape picked for it, and the creator's small photos on the page follow that shape too.
- **Pages that kept loading for minutes.** Opening a page that asks the database many things at once, such as the admin
  overview, could leave its database connections waiting forever and take the other pages down with it. Each connection
  now sends one statement at a time.
- **"No payment method" in the admin area** also lists creators whose only method is a USDC address, which takes no
  payments while USDC is paused. The setup reminder already counted them that way.
- **Logging out** now ends the session on the server as well as in the browser. Your other devices stay logged in.

### Removed

- **Applications for early access:** the form, its review actions and email, and the `GATED_SIGNUPS` setting. Anyone can sign in
  with GitHub and create a page, as before. Applications already sent stay in the database
  ([#433](https://github.com/Renanuya/buymeatokens-oss/pull/433)).

## [0.2.0] - 2026-12-27

### Added

- **New home page:** a new hero, a self-playing payment demo that matches the real support card, a shorter FAQ, and the blog
  and Discord together on one screen. Clicking the token in the headline tosses it
  ([#126](https://github.com/Renanuya/buymeatokens-oss/pull/126), [#127](https://github.com/Renanuya/buymeatokens-oss/pull/127)).
- **Project picker in the setup:** it suggests your public repos with the most stars and searches the rest, public forks
  included, and offers the repo's name as the project name ([#203](https://github.com/Renanuya/buymeatokens-oss/pull/203), [#236](https://github.com/Renanuya/buymeatokens-oss/pull/236)).
- **The blog is published from the database:** new and edited posts go live without a deployment, and automation can
  publish through `POST /api/blog/publish`. See [docs/maintainers/releasing.md](maintainers/releasing.md#publishing-blog-posts)
  ([#242](https://github.com/Renanuya/buymeatokens-oss/pull/242)).
- **Visit counts for our own pages** with Vercel Web Analytics, without cookies. Creator pages, the dashboard and private
  links are never sent, and query strings are removed. The Privacy Policy describes it ([#424](https://github.com/Renanuya/buymeatokens-oss/pull/424)).
- **`funding.json`:** a [funding manifest](https://buymeatokens.com/funding.json) for funding directories, with the live
  payment methods and prices ([#76](https://github.com/Renanuya/buymeatokens-oss/pull/76), [#427](https://github.com/Renanuya/buymeatokens-oss/pull/427)).
- **For contributors:** `npm run db:seed` fills a local database with demo creators, and the local login offers a sample
  dashboard and a sample setup ([#124](https://github.com/Renanuya/buymeatokens-oss/pull/124), [#208](https://github.com/Renanuya/buymeatokens-oss/pull/208)). Shared UI parts have a guide,
  [docs/design-system.md](design-system.md), and a check, `npm run check:ui` ([#348](https://github.com/Renanuya/buymeatokens-oss/pull/348)). `npm run lint` runs on every pull
  request ([#417](https://github.com/Renanuya/buymeatokens-oss/pull/417)).
- **Blog post with our own data:** how many projects posted to Show HN have an AI co-author line in their commits, month
  by month, with a chart, a table and a CSV.
- **Token cost calculator** in the blog post about 1 million tokens, with current Claude prices. The Claude Code guide
  and three related posts are corrected against the December 2026 docs, and there is a new guide to funding an open source project. Blog titles no
  longer end with the site's name in search results.
- **Color theme:** switch between light and dark with one button in the site header. Until you do, the site follows your
  device. The choice is remembered across visits.
- **A note about names and messages:** the support form says they are public, where else a creator can share them and
  that an empty name shows as “Someone”. The Privacy Policy names the same places and how to have a note removed.
- **Discord roles on buymeatokens.com:** the community server's role button is answered by the site itself
  (`/api/discord/interactions`), so it works at any hour. One GitHub sign-in through the site's GitHub app checks
  both roles and grants every one that applies (Creator for a page, Contributor for a merged pull request). The
  private reply in Discord disappears 10 seconds after its link is opened. The outcome shows on `/discord/roles`,
  a page in the site's own design.
- **Add to README.** The badge builder, on the setup summary and the dashboard, and the project on the Page tab can put
  the badge straight into your project's README. GitHub asks once for access to your public repos; the badge goes above the README's sponsor
  or donation links, else at the top of a support section, else at the end, as one commit (a pull request when the
  default branch is protected). Fenced code, HTML blocks and comments are left alone, a README that already has the
  badge isn't touched, and the token is used for that one change and revoked right after.
- **README checks are for admins.** The "Project README: Integrated · Checked …" line and *Check my README* are gone
  from the creator dashboard; the README status stays on the admin pages, and the daily checks keep running.
- **Three new badge themes:** paper, slate and mist join dark, light, iris and lilac for every README badge style
  (`?theme=paper|slate|mist`) and the website button (`data-theme`), with swatches in both builders
  ([#23](https://github.com/Renanuya/buymeatokens-oss/issues/23)).
- **Analytics share links:** ready-to-copy X and LinkedIn links credit visits to the corresponding source
  ([#167](https://github.com/Renanuya/buymeatokens-oss/pull/167)).
- **Automatic README adoption checks:** one hour after completing signup, the minute worker checks the creator's
  selected project, then their public repositories updated in the preceding two hours. Admin registrations show
  whether their own link or badge was found and link to the matching repository.
- **README integration checks:** admins can queue public GitHub repositories, track integration and removal,
  filter initial outreach candidates and export CSV. Creators can check their saved project from the dashboard
  ([#132](https://github.com/Renanuya/buymeatokens-oss/issues/132)).
- **Atatürk memorial:** `/ataturk` opens with an animated signature, then shows an archival portrait,
  an English quotation and a dedication. The desktop layout fits one screen, with readable scrolling on mobile
  ([#123](https://github.com/Renanuya/buymeatokens-oss/pull/123)).
- **README badges:** two new styles (`goal`, `supporters`) in the dashboard badge picker and at
  `/api/badge/<username>?style=goal|supporters`. The goal badge shows the creator's progress toward their
  funding goal in its chip (`12M / 50M`) ([#23](https://github.com/Renanuya/buymeatokens-oss/issues/23)).
- **Change your page address.** A *Page address* card under Settings moves the page to a new handle, with a live
  availability check and a confirmation, once every 90 days. For 10 days the old handle still leads to its creator:
  the page and its thank-you page redirect (temporarily, with the query string), and README badges, the supporter
  wall, preview images and referral links keep working. After that anyone can take it, so Settings shows the date to
  update links by ([#108](https://github.com/Renanuya/buymeatokens-oss/issues/108)).
- **The leaderboard on the home page, and no more empty board.** A "Most supported" row after *How it works* shows
  the all-time top four with their tokens and rank. While fewer than four have support, it is filled with creators to
  discover, without ranks or tokens ("Projects to discover" when nobody has support yet). A board view with no support
  shows random creators instead of an empty card. Those who turned the leaderboard on come first, then other listed
  pages; pages in test mode are left out. The footer link moved next to *Project directory*
  ([#101](https://github.com/Renanuya/buymeatokens-oss/issues/101)).
- **Discord: "Send test message"** next to a connected webhook. It posts one message in the real format, headed as a test,
  so a creator can see what support will look like and that the channel receives it. It shares the limit of 5 requests
  per 10 minutes with checking a pasted webhook, and nothing is stored ([#103](https://github.com/Renanuya/buymeatokens-oss/issues/103)).
- **Discord notifications**: a creator can paste a Discord webhook URL under Account and get a message in their channel
  when someone supports them, batched like the email (up to five supporters, then "and N more"), with the supporter's
  name, tokens and message as the public page shows them, and no dollar amounts. The URL is stored encrypted, never shown
  again and redacted from logs; it is validated against an exact list of Discord hostnames when saved and before every
  request, and requests never follow a redirect. Names and messages are made inert (no mentions, links or markdown) and
  nothing can ping anyone. A 429 is retried, a deleted webhook is disconnected, and an ambiguous failure is never resent.
  See [docs/emails.md](emails.md#discord-notifications).
- **Signed webhooks**: creators can add up to 3 HTTPS endpoints under Account > Webhooks and get a signed
  `support.confirmed` event when a payment is confirmed (Stripe, PayPal or USDC) and `support.reversed` when a PayPal
  payment is reversed. The event is written by the same SQL statement that confirms the payment, so it is never lost
  or doubled. Deliveries retry with backoff, endpoints that keep failing are disabled, secrets are shown once and can
  be rotated with a 24 hour overlap, and every URL is checked against private and internal addresses before each send.
  See [docs/webhooks.md](webhooks.md). The developer API and Discord roles are still to come.
- **Stream alerts**: an opt-in browser source for OBS Studio and Streamlabs Desktop that shows "Alex supported you with 1M tokens!"
  when a payment is confirmed. The dashboard's *Stream alerts* card makes a private URL (shown once; only its hash is
  stored), regenerates or disables it, and previews a test alert that creates nothing. Duration, sound, amount, message
  and theme come from the URL. The feed returns only name, tokens, message and amount of confirmed support, and never
  replays old support when the source reloads. Stripe payments still count when they are confirmed, so a card payment
  can show late; see [docs/stream-alerts.md](stream-alerts.md).
- **Project directory** (`/directory`): creators can opt in (off by default) from their page settings and pick one category and one
  language from fixed lists. Visitors search by the start of words in a name or description (full-text, on a partial GIN index)
  and filter by category and language. Pages in Stripe test mode aren't listed. The plain listing is cached for five minutes
  and is in the sitemap; searches (`/directory/search`) are dynamic and `noindex`. Adds three nullable columns and two
  indexes on `users`. There are no free-form tags yet.
- **Leaderboard** (`/leaderboard`, plus `/leaderboard/daily`, `/weekly` and `/monthly`): the most-supported projects, ranked by
  AI tokens received over the last 24 hours, 7 days, 30 days or all time, with the supporter count beside each. It is
  opt-in: nobody is listed until they turn on *Show my project on the leaderboard* under Account. Only creators with a
  listed page in live mode appear, and it never shows dollar amounts. It ranks recorded support, not verified popularity.
  Refreshed every 5 minutes; linked from the footer and the sitemap.
- **Monthly funding goals**: a goal is now one-time (as before, the default) or monthly. A monthly goal counts the
  confirmed support of the current calendar month, across card, PayPal and USDC, in the creator's current mode, and
  starts over on the 1st with no job or stored counter: progress is summed when the page loads, by confirmation
  time, so a late-confirmed payment counts in the month it was confirmed and a reversed one drops out. Months are UTC.
  The setup's goal step and the settings form got a "Resets" choice, and the public bar says "this month". One
  function, `goalReached` in `src/lib/donations.ts`, feeds the page, the dashboard and the link-preview image. New
  column `users.goal_period`, index `donations_paid_window` and statistics `donations_paid_at_stats`.
- **Thank-you note**: creators can pin a short note (up to 280 characters, plain text) to their page. It shows above the
  supporter list, only when set, and is editable in the settings form (with the live preview) and in the guided
  setup's token-use step. Control, zero-width and bidi characters are removed and whitespace is collapsed. One
  additive column, `users.thank_you`; setup progress is unchanged.
- **Write with AI without a GitHub repo.** The guided setup's description step now shows the button whenever AI drafts are on, not only when the project link is a GitHub repo. Without a repo the draft is written from what is already saved (project name, link as text and token use: the details the public page shows), never from a fetched page, and the prompt allows no invented features or claims. It counts against the same per-creator and daily caps.

- **Community Discord** (https://discord.gg/CbaChQphmW): a place to give feedback, show projects and meet other open source developers and
  supporters. The home page closes with an invitation card, the roadmap's community card leads with it, the site
  footer and the dashboard's account menu link to it, and so do the README (link, Discord badge and a
  *Community* section), SUPPORT.md, CONTRIBUTING.md, `llms.txt` and the organisation's structured data. The invite
  lives in one place: `DISCORD_URL` in `src/lib/config.ts`.

- **Website button** (`public/widget.js`): one script tag puts a *Buy me AI tokens* button on any website, floating in
  a corner (`data-position="left"` for the left) or in place (`data-mode="inline"`), in the badge colours
  (`data-theme`). It renders in a shadow root, so the site's CSS can't touch it, draws nothing for a missing or
  invalid `data-user`, adds only one floating button however many times it's included, and shrinks to the round mark
  on touch phones. It sets no cookies and makes no requests; the link opens the creator's page in a new tab with the
  site as referrer, so Analytics names the site. The dashboard's card is now *Get found*, with a *Website* tab
  (`/dashboard#website-button`) that previews the real script in a sandboxed frame and also offers an image link for
  sites that don't run scripts.
- **Creator link previews**: every creator page has its own preview image for X, LinkedIn, Discord, Slack and
  messaging apps (`[username]/opengraph-image.tsx`): their GitHub avatar (or initials), name, project and the start
  of their description, the goal's progress or their totals, and the button. Names with accented letters use Inter
  Tight's Latin Extended subset. The CDN keeps each card for an hour.

- **Get found on GitHub.** The dashboard's README badge card is now *Get found on GitHub*, with two tabs: Badge and
  Supporter wall ([#31](https://github.com/Renanuya/buymeatokens-oss/issues/31)). `/dashboard#supporter-wall` opens
  the wall's tab.
  - **Supporter wall** (`/api/wall/<username>`): an SVG card for the README with the creator's latest supporters by
    name (each person once, anonymous support counted), the token total and a button. The default snippet follows
    GitHub's light and dark mode with a `<picture>`; Light and Dark give plain Markdown. Names are drawn in Inter
    Tight, which now carries accented Latin letters (Latin-1 and Latin Extended-A); names in other scripts use the
    viewer's system font. Copies count in the admin's badge stats and as a README step for the setup reminder.
  - Analytics shows visits from the wall as their own source, *Supporter wall* (`?ref=wall`).
  - A third tab that set up GitHub's Sponsor button (FUNDING.yml) shipped briefly and was taken out again: GitHub also
    needs Sponsorships turned on per repository and only lists custom links as plain text, so it didn't earn its place.
- **Support emails.** A creator gets an email when someone supports them, with each supporter's name, amount, payment
  method and message, and a button to say thanks from the dashboard ([#19](https://github.com/Renanuya/buymeatokens-oss/issues/19)).
  - At most one email per creator every ten minutes: payments that arrive in between are bundled into the next one,
    which lists up to five supporters and counts the rest.
  - Creators can turn it off under *Account → Emails*. Support that arrives while it's off is never announced later.
  - Each payment is claimed before sending, so it's announced at most once. Only payments confirmed after this
    release and within the last seven days are announced. Refunded support that wasn't announced yet never is.
  - The Privacy Policy lists the new email.
- **Site alerts** for the operator (`src/lib/ops.ts`). Uncaught server errors (through `onRequestError` in
  `src/instrumentation.ts`) and payment problems are grouped into `ops_events` and emailed to `OPS_ALERT_TO` (or
  `EMAIL_TEST_TO`): new problems at once, repeats at most hourly, and no more than one email every ten minutes.
  *Admin → Alerts* lists the last seven days.
  - PayPal notifications now raise an alert when PayPal doesn't verify them, when the money went to another receiver
    or currency, when PayPal holds a payment (with its `pending_reason`, for example `unilateral` when the creator's
    email has no PayPal account yet), and when a completed payment matches no support. Before, these were silently
    ignored.
  - Every place that logged a payment, sign-in or email error with `logError` now uses `reportError`, which logs and
    records the alert.

- **Analytics** tab in the dashboard (`/dashboard/analytics`). It shows the creator's page visitors over 7 days,
  30 days or 12 months, and a conversion funnel: visitors, then people who pressed a support button, then
  confirmed support. It also lists where visitors come from: the README badge, GitHub, X, LinkedIn, Threads,
  Discord, YouTube, search engines, AI assistants, other sites by domain, and the creator's own tagged links.
  Support is credited to the source of the visit that led to it.
  - It's counted without cookies and without storing IP addresses. A visit becomes a one-way mark from a random
    daily salt, and marks and salts are deleted when the UTC day ends. Only daily totals are kept, and bots and
    the creator's own visits don't count.
  - README badge and share-button links now carry `?ref=badge`, `?ref=x` and so on. The page removes the tag
    from the address bar after reading it.
  - A "Share links" card gives a ready link for Discord, YouTube and a newsletter, plus one for any place the
    creator names. These places don't pass on where a visit came from, so without a tagged link their visits
    would count as Direct. Discord and YouTube are also recognised by their referrer.
  - The Overview's page card shows the last 30 days' visitors.
  - The Privacy Policy describes the counting, and the roadmap marks creator analytics as shipped.

### Changed

- **Calmer light and dark themes:** softer page and card colours with readable contrast, and the same filled icons and
  selected states across the support form, creator pages and dashboard ([#397](https://github.com/Renanuya/buymeatokens-oss/pull/397), [#418](https://github.com/Renanuya/buymeatokens-oss/pull/418), [#440](https://github.com/Renanuya/buymeatokens-oss/pull/440)).
- **Redesigned roadmap, Payments, Account and legal pages** ([#396](https://github.com/Renanuya/buymeatokens-oss/pull/396)). The roadmap, directory and leaderboard now
  share one header and control layout ([#440](https://github.com/Renanuya/buymeatokens-oss/pull/440)).
- **The site menu leads to the directory, leaderboard and roadmap,** and signed-in visitors get links to their dashboard
  and page instead of sign-up ([#46](https://github.com/Renanuya/buymeatokens-oss/pull/46), [#47](https://github.com/Renanuya/buymeatokens-oss/pull/47), [#113](https://github.com/Renanuya/buymeatokens-oss/pull/113), [#117](https://github.com/Renanuya/buymeatokens-oss/pull/117)). The 404 page links to the directory ([#166](https://github.com/Renanuya/buymeatokens-oss/pull/166)).
- **Claiming a page** starts with an empty address and suggestions to pick from, and the Terms and the Privacy Policy are
  each reviewed and accepted in their own dialog ([#195](https://github.com/Renanuya/buymeatokens-oss/pull/195)).
- **Faster pages:** the blog is served from a cache, creator pages read the database once, and the header's links no longer
  reload the whole page ([#416](https://github.com/Renanuya/buymeatokens-oss/pull/416)).
- **A deleted account's page name stays unavailable for 30 days,** so old links and badges don't lead to someone else's
  page ([#412](https://github.com/Renanuya/buymeatokens-oss/pull/412)).
- **Sign-in says what it reads:** `/apply` and `/login` show the same note about your GitHub profile and email
  ([#312](https://github.com/Renanuya/buymeatokens-oss/pull/312)).
- **Creator pages show no zeros.** Tokens received and the supporter count appear with the first support.
- **Add to README** says that GitHub access is used once, for that README, and then revoked.
- **USDC is inactive for now** because of legal uncertainty, with no confirmed date for turning it back on. It stays
  visible with that reason, but can't be used or connected. Saved addresses and past support are kept, and creators
  who connected a wallet get one email about it.
- **The guided setup is three steps instead of eight:** claim your page, pick the project, then choose how you get
  paid, last, so the setup ends on the step that lets the page take support. The description, token use and
  thank-you note, goal and links are set in Settings, and old step links lead there too; the summary ends on
  *Customize page* and *Open page*. The project is a GitHub repository: other links are refused, and flagged as soon
  as the creator leaves the field. Creators who were partway through keep their place on the new scale
  (one-time ledger migration `guided-setup-three-steps-v1`): past the old project step, only payments is left.
- **One rate on every page: 1M AI tokens = $1.** Creators no longer set a price. Supporters pick 5M, 10M or 25M AI
  tokens (5M to start) or any amount up to 500M, and tokens read as dollars on pages, badges, goals and the leaderboard.
  Every checkout charges the fixed rate on the server; a PayPal payment of exactly what its checkout asked for keeps the
  amount the supporter picked, and any other confirmed amount counts at 1M per dollar. `users.unit_price_cents` stays in
  the schema, unread. Goals keep their token numbers, so a 50M goal now stands for $50.
- **One message style.** Every error and result on the site is a small filled icon and the text, with no box, right
  under what it's about: a field, the form's last field, or the top of the card or page (`Message` in
  `src/components/form-message.tsx`). Errors are red with an exclamation icon, results iris. Form answers, field
  errors, the address check, repo search, payment forms, toggles, webhooks, sign-in, the creator page, USDC results,
  the waitlist, replies and the copy notice all use it, and every invalid field gets the same red border. A form's
  last answer goes as soon as the form is edited, so an old error never sits next to a new one.
- **Edit your page on the page.** The Page tab shows your real page, drawn by the same component as `/<username>`
  with paying switched off. Each part (name, goal, project, about, where the tokens go, links, thank-you note) has a
  dashed outline and a pencil, with room around it; an empty part is a dashed box with its title and Add. Opening a part
  puts its fields under it, and the page shows every change at once (a newly typed repo gets its GitHub numbers).
  Nothing is saved until **Save** in a bar that rises from the bottom as soon as anything differs from what's saved,
  next to **Preview** (the page exactly as visitors will see it) and **Discard**. A part's **Done** checks it the way
  the save will (`parseProfileForm` in `src/lib/profile-form.ts`, shared with the server) and folds it away;
  **Undo changes** puts one part back. Leaving the page with unsaved changes asks first. Click your name to type over
  it, and the camera on your photo opens a dialog to move and zoom it (drag, two fingers, the wheel, the slider or the
  keyboard) before it shows; it uploads with Save (a 512px square made in the browser, kept in `user_avatars` and
  served from `/api/avatar/<id>`; GitHub sign-ins no longer replace it). The goal and support card stay in view while
  you scroll, as on the page. `#about` and the other part links open that part; page address and directory sit under
  the page and save on their own.
- **The page editor reads like the page** ([#232](https://github.com/Renanuya/buymeatokens-oss/issues/232)).
  - **Frames:** they are quieter, with card-sized corners and one title size. An *Edit* label on the outline shows
    on hover (always on touch screens).
  - **About:** it is written in place, in the page's own type. The formatting buttons sit beside its heading, and
    "What are you building?" is a faint placeholder; there are no Write / Preview tabs.
  - **Thank-you note:** empty, it is the pinned note with its example faint.
  - **Goal:**
    - Empty, it is the dark goal card ("No token goal set") with Add where the percent shows.
    - A new goal starts at 10M. Its amounts are tiles like the support card's (tokens and dollars), without *None*
      or the "$ of support" strip.
    - *Remove goal* takes the part back to its empty card.
  - **Opening a part:** it opens where it was clicked and grows in one movement. The page moves only as far as it
    takes to show Done.
- **Where the tokens go is a list:** up to 6 lines of up to 100 characters, one box each (Enter starts the next line,
  pasted lines get boxes of their own, ideas fill the next empty box). A leading "- " is no longer shown on the page.
  Pages saved before keep their text as it is; when one is edited, every line shows, the ones past the limits are
  flagged, and it saves once they fit, so nothing is cut without the creator choosing.
- **Copy error notifications:** a compact notice in the site palette adds retry and dismiss controls,
  stays within mobile screens and remains visible above clipped previews.
- **New pages start on the leaderboard and in the project directory.** Both are turned on when a creator
  claims their page during onboarding, and each can be turned off on its own. Pages that already exist keep their
  choice, and the usual rules (a payment method, a description, live mode) still decide who shows
  ([#133](https://github.com/Renanuya/buymeatokens-oss/issues/133)).
- Creator profile sections now have clear 24px / 28px headings. Replaced the tiny all-caps labels across
  the site and emails with readable sentence-case text; a typography policy check prevents their return in CI.
- Creator profiles align badges below their statistics, justify the full-width bio, and use matching filled
  icons. Supporter sections have an external heading, a pinned creator note, connected minimal replies and
  compact heart reactions with an accessible creator label.

- **Merging to `main` deploys production.** `.github/workflows/deploy.yml` deploys a commit to Vercel once CI passes for
  its push to `main`, then checks the home page and a badge. It skips a commit that `main` has already moved past, never
  runs for pull requests, and keeps the token in the `production` environment, which only `main` can use. See
  [docs/maintainers/releasing.md](maintainers/releasing.md).
- **The roadmap page is built from GitHub issues** labelled `roadmap` (`src/lib/roadmap.ts`, [docs/roadmap.md](roadmap.md)),
  refreshed every five minutes. Closing an issue as completed moves it to *Shipped* (as not planned, it drops off); the open issue labelled `roadmap: now` is the
  *Now* card, and its task list becomes the card's tiles (ticked boxes show as done); a hidden block in each issue sets
  the title, summary, icon, order and links shown on the page. Nothing on the page is edited by hand any more. Two
  closed issues stand in for shipped work that had none (#77, #78), and the community card closes the page without
  counting as a milestone.
- The roadmap's *Now* card shows what the current priority is working through (for pooled payments: custody,
  payouts, ways to pay and the law) and links to its issue and the Discord. The *Shipped* card shows the latest three,
  each with a short description, then the changelog link; the "Show more" fold is gone.
- The dashboard Overview shows the creator's Early supporter and Contributor badges under their name instead of
  at the far right of the header.
- The compact README badge (`?style=flat`) always shows a count. Before the first support it reads `0M tokens`
  instead of `support`, so creators see the format their badge will keep.

- `/roadmap` has a shorter layout. Shipped milestones no longer take a full card each: they sit in a compact
  Shipped list, links kept, next to the current priority. A progress bar sits up top and the rest of the plan is a
  grid of smaller cards. The page is about a third shorter on desktop.

- Privacy Policy, updated November 26, 2026:
  - It names Groq as the provider behind "Write with AI".
  - It says the creator's email also receives the welcome and the setup reminder.
  - It drops the "analytics providers" wording; we don't use analytics.
  - The Terms keep their own date.

- `/roadmap` marks the legal framework as done and links to the Terms, and `/about` points to the Terms and the
  Privacy Policy instead of saying they're still being prepared.

### Removed

- Retired branded platform comparisons and their blog post, removed promotional comparison copy and links,
  and updated search discovery materials to describe the product neutrally ([#171](https://github.com/Renanuya/buymeatokens-oss/issues/171)).
- Paddle subscriptions and everything that only existed for them: the webhook, the Billing page, the $5 threshold
  with its grace period and paused support button, and the `BILLING_ENABLED`, `BILLING_COUNT_TEST_MODE` and Paddle
  settings. Billing was never switched on, so no creator is affected. Lifetime free access and the planned pricing on
  `/about` stay. The code is in v0.1.0 if it's ever needed again.

### Fixed

- **Partial PayPal refunds** take off only what was refunded instead of the whole payment, and a Stripe checkout paid after
  it was marked expired is found and counted ([#343](https://github.com/Renanuya/buymeatokens-oss/pull/343)).
- **Custom amounts** stay as typed, with an error when they aren't whole dollars from $1 to $500, instead of being
  rewritten ([#310](https://github.com/Renanuya/buymeatokens-oss/pull/310)).
- **Test-mode support is labelled** in README badges and kept apart from live totals in support emails ([#311](https://github.com/Renanuya/buymeatokens-oss/pull/311)).
- **The setup's last screen** calls the page a preview until a live payment method is connected ([#316](https://github.com/Renanuya/buymeatokens-oss/pull/316)). Payment
  methods are saved before the setup moves on ([#201](https://github.com/Renanuya/buymeatokens-oss/pull/201), [#204](https://github.com/Renanuya/buymeatokens-oss/pull/204)).
- **The page editor keeps your changes:** typing during a save is no longer lost ([#314](https://github.com/Renanuya/buymeatokens-oss/pull/314)), and browser Back and Forward
  ask before dropping unsaved changes ([#337](https://github.com/Renanuya/buymeatokens-oss/pull/337)). The photo cropper's buttons stay visible on short screens ([#318](https://github.com/Renanuya/buymeatokens-oss/pull/318)).
- **Page address check:** a failed availability check shows an error with *Retry* instead of staying on "Checking…"
  ([#315](https://github.com/Renanuya/buymeatokens-oss/pull/315)).
- **Directory and leaderboard:** a failed load is no longer shown as an empty list ([#326](https://github.com/Renanuya/buymeatokens-oss/pull/326)), a page number past the end
  shows the last page ([#323](https://github.com/Renanuya/buymeatokens-oss/pull/323)), a search that is too short says so ([#325](https://github.com/Renanuya/buymeatokens-oss/pull/325)), and projects to discover show the
  project's name ([#307](https://github.com/Renanuya/buymeatokens-oss/pull/307)).
- **Keyboard and screen readers:** the dashboard charts, repository picker, payment methods, README tabs, option groups and
  account menu work with the keyboard ([#306](https://github.com/Renanuya/buymeatokens-oss/pull/306), [#320](https://github.com/Renanuya/buymeatokens-oss/pull/320), [#321](https://github.com/Renanuya/buymeatokens-oss/pull/321), [#322](https://github.com/Renanuya/buymeatokens-oss/pull/322), [#324](https://github.com/Renanuya/buymeatokens-oss/pull/324), [#334](https://github.com/Renanuya/buymeatokens-oss/pull/334)). The support form's name and message keep visible
  labels ([#333](https://github.com/Renanuya/buymeatokens-oss/pull/333)).
- **USDC:** once a transfer is sent, the button checks it instead of asking the wallet for a second one, and submitted
  transfers are recorded so they can be checked again later ([#84](https://github.com/Renanuya/buymeatokens-oss/pull/84), [#313](https://github.com/Renanuya/buymeatokens-oss/pull/313)). USDC is inactive for now (see *Changed*), and blog posts
  no longer offer it ([#429](https://github.com/Renanuya/buymeatokens-oss/pull/429)).
- **Malformed URLs** no longer cause a server error ([#428](https://github.com/Renanuya/buymeatokens-oss/pull/428)).
- **Smaller fixes:** creator emails greet people by their whole name, the earnings card counts "Payments" ([#349](https://github.com/Renanuya/buymeatokens-oss/pull/349)),
  and "Copied" stays for its full time when you copy twice ([#362](https://github.com/Renanuya/buymeatokens-oss/pull/362)).
- **A check of every page:** the site has its own error pages; the pay button on a creator page can always be reached; price
  tables fit on phones; removing a Stripe key, a wallet or a reply asks first; the menu marks the current page; keyboard focus
  shows everywhere; and text follows the browser's size setting, up to 200%
  ([#400](https://github.com/Renanuya/buymeatokens-oss/issues/400) to [#408](https://github.com/Renanuya/buymeatokens-oss/issues/408)).
- **Test mode only where it is true:** a page with a Stripe test key and PayPal connected shows real support and says that
  only cards are in test mode. The supporter wall and link preview mark test support, and the README goal badge counts monthly
  goals like the page does. A second PayPal payment through one link is recorded as its own support
  ([#399](https://github.com/Renanuya/buymeatokens-oss/issues/399)).
- **Page editor:** The Done button uses the filled style in every section so it is easier to spot ([#235](https://github.com/Renanuya/buymeatokens-oss/pull/235)).
- **Fine-grained GitHub tokens are redacted.** Logs and operator alerts blank out `github_pat_` tokens too, not only
  the classic `ghp_`-style ones, and the source check treats them as key-like literals.
- **Add to README reaches GitHub again.** GitHub refused the separate return address it used, so it now comes back
  through the app's one registered callback, which hands "readme." states to the README step (as it does Discord's).
- **The Page tab's Preview shows only the page.** The page address and directory settings and the Account line under
  it are hidden while previewing, so nothing reads as if it will appear on the live page
  ([#223](https://github.com/Renanuya/buymeatokens-oss/issues/223)).
- **Dashboard and slow Stripe:** the dashboard now gives Stripe reconciliation at most 3 seconds and every Stripe
  request a 15-second timeout, so a slow or unavailable Stripe no longer keeps the dashboard from loading. Payments
  left unchecked are confirmed on the next visit or by the daily cron, which has its own 30-second Stripe budget
  ([#147](https://github.com/Renanuya/buymeatokens-oss/issues/147)).
- **An unreadable answer from Stripe is reported as one.** A successful status with a body that isn't JSON used to
  surface as a `TypeError` in the operator alerts (checkout, key check and reconciliation); it now says Stripe sent a
  response we couldn't read.
- **A second Save in the payment forms no longer makes the form jump.** The last answer stays until the next one
  arrives, and a setup payment panel that opens again starts without the old "Saved.".
- **A project name needs a letter or a digit.** A name like "-" falls back to the repo's name.
- **No "(optional)" on the support form.** The name and message fields, and the landing page demo, just say what
  goes in them.
- **Enter on the setup's project step checks the link instead of skipping the step.** Enter used to press *Skip*, so
  a wrong link looked accepted. A wrong link now keeps the creator on the step (and the Settings row open) with the
  error under the field; *Skip* skips only when it's clicked.
- **Clipboard failures:** copy controls announce denied or unavailable clipboard access, allow retrying,
  and record badge copies only after a successful write ([#164](https://github.com/Renanuya/buymeatokens-oss/pull/164)).
- Restore the previous PostgreSQL client after production dashboard and creator-page requests exceeded the
  function time limit. Slow database initialization, migrations and queries now log their stage without SQL,
  connection URLs or user data.
- The dashboard header logo now links to the home page, while the Overview tab still opens the dashboard
  ([#128](https://github.com/Renanuya/buymeatokens-oss/issues/128)).
- **Handles that would hide a page or impersonate someone can't be claimed** (`src/lib/username-rules.ts`):
  - The newer routes (`apply`, `directory`, `leaderboard`, the preview images, `widget`…) are reserved, so no
    creator page can end up hidden behind them.
  - Handles made only of official-sounding words ("support", "official-team", "destek") or containing
    "buymeatokens" are reserved.
  - National founders and symbols of every country (Atatürk, Washington, Gandhi, Mandela, Bolívar, Ho Chi Minh…, by
    full name so first names stay free) and states and public bodies are never available. The latter means
    government, ministries, police, armies, embassies, parliaments, tax and customs, and the FBI, IRS, NHS, UN,
    UNICEF, NATO and the like, in several languages and in the usual scam shapes ("irs-refund", "police-department",
    "us-embassy").
  - Company and product names (OpenAI, Anthropic, PayPal, Stripe, GitHub, Google…) are kept for their owners, with a
    message to email hello@buymeatokens.com if that's you.
  - Variants count: dashes, trailing numbers, look-alike digits and words like "official", "support" or "resmi"
    around the name. Existing handles are not affected, and setup never suggests a blocked name.
- **Signed webhooks refuse Discord and Slack URLs** with a message that points to the Discord section, instead of saving
  an endpoint whose tests and deliveries could only fail with a 400. A test that gets a 4xx now says the endpoint
  rejected the event. Unexpected errors when adding, rotating, deleting or testing are reported to the operator
  instead of being swallowed ([#102](https://github.com/Renanuya/buymeatokens-oss/issues/102)).
- The project directory and the leaderboard showed nobody in local development: accounts from "Continue without
  GitHub" were left out everywhere. They now count wherever dev login is on, and production is unchanged.
- **Project names are checked for explicit or offensive language** on the server: in the guided setup, the settings
  form and the application form (`src/lib/name-moderation.ts`). Case, spacing, look-alike letters and leetspeak
  are handled, and ordinary words that merely contain a term (Scunthorpe, cockpit) pass. A name taken from the project
  link that fails the check is left out and the page shows the link instead. Existing names are not changed.
- A test of account deletion failed about once in a hundred runs.
- The 404 page no longer logs "Encountered a script tag while rendering React component" in development, and keeps the
  signed-in header buttons: the two inline scripts in `<head>` follow Next.js's pattern for scripts that run before
  hydration.
- The landing intro plays on the first visit only: a reload, a new tab, a later visit, a full page load (the header
  and footer links) or a client-side navigation back to `/` no longer shows it again, not even for a frame
  ([#20](https://github.com/Renanuya/buymeatokens-oss/issues/20)).

### Security

- **Deleted profile photos disappear from caches** within minutes; before, a browser could keep one for up to a year
  ([#341](https://github.com/Renanuya/buymeatokens-oss/pull/341)).
- **Analytics receive only the referring site's host,** never the full address a visitor came from ([#309](https://github.com/Renanuya/buymeatokens-oss/pull/309)).
- Other sites can't show our pages in a frame, browsers no longer guess file types, and simultaneous requests can't get
  past the daily AI draft limit ([#411](https://github.com/Renanuya/buymeatokens-oss/pull/411)).
- `.` and `..` are rejected as GitHub owner or repo names ([#48](https://github.com/Renanuya/buymeatokens-oss/pull/48)).

## [0.1.0] - 2026-11-26

The open source launch.

### Added

- The full source code of buymeatokens, published under the AGPL-3.0.
- Contributor docs: contributing guide, code of conduct, security policy, governance, roadmap and architecture notes.
- CI on every pull request: typecheck, tests, production build and a secret scan.
- Issue and pull request templates, CODEOWNERS for sensitive areas, Dependabot updates.
- A local Postgres for development (`compose.yaml`).

- The site links to its source: a footer link, the home page FAQ and `/about`. `/roadmap` marks open source as
  done and links to Discussions → Ideas. A launch post (a draft until launch day) and a Sponsor button.

### Security

- Outside a deployment, the app refuses to apply its schema to a non-local database unless `ALLOW_REMOTE_SCHEMA=1`
  is set, so a dev server, a local build or a script can no longer migrate production by accident.
- Operator scripts are dry runs unless given `--apply`, print the database host first, and take production from an
  explicit `PROD_POSTGRES_URL`.
- Saved Stripe keys only decrypt with a full 16-byte GCM tag.
- `/admin` only accepts GitHub sign-ins; a development login with an admin's name is never an admin.
