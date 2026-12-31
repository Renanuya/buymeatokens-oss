# 0005. Two script policies: a nonce where pages are rendered per request, inline scripts allowed where they are stored

- Status: Proposed
- Date: 2026-12-30

## Context
The Content Security Policy only said who may frame our pages. A fuller one limits which scripts run, as a second layer of
defense in case a mistake ever lets foreign code into a page ([#460](https://github.com/Renanuya/buymeatokens-oss/issues/460)).
Next.js writes inline scripts with the page's data into every page. A nonce allows exactly those, but it has to be new for
each request, so it can't be in a page that is prerendered and stored.

## Decision
- **Creator pages, sign-in, setup, dashboard, admin and stream alerts** are rendered per request already. `src/proxy.ts` gives
  them a nonce. These are the pages with payments, accounts and text people typed.
- **The home page, blog, directory, leaderboard, roadmap and legal pages** keep their caching. They get the same policy from
  `next.config.ts` with inline scripts allowed. It still stops scripts, connections and forms to other sites.
- The layout's own inline scripts are allowed by hash (`HEAD_SCRIPTS` in `src/lib/csp.ts`), since both kinds of page share it.
- It starts as `Content-Security-Policy-Report-Only`, which blocks nothing. Browsers report to `/api/csp-report`, and admins
  see the groups under *Alerts* as `[csp]`. They are never mailed. Reports hold the rule, the kind of page and a host only.
- During the trial the enforced header on pages with a nonce also has a made-up `script-src-trial` directive. Next.js on Vercel
  finds the nonce there and nowhere else, and browsers skip it with a note in the console.
- The API, the README badge and `widget.js` are unchanged. A policy on our pages has no say over the sites that embed them.

## Consequences
- Caching stays as it is. Each view of a page with a nonce also runs the proxy, which on Vercel is one more function call.
- On the stored pages an injected inline script would still run.
- Moving from a stored page to the dashboard by a link keeps the first page's policy until the next full load.
- Before it is enforced:
  - An address that doesn't exist inside `/dashboard`, `/admin` and the like shows the stored 404 page, whose scripts have no
    nonce. Enforced, its text would still show but its buttons wouldn't work.
  - Without JavaScript, a card payment goes from our form to Stripe. A creator whose Stripe account uses its own checkout
    domain would need that address allowed in `form-action`.
  - USDC support is paused and has to be tried when it returns.

## Alternatives considered
- **A nonce on every page.** Every page would be rendered for every visitor, which is slower and costs more.
- **Inline scripts allowed everywhere.** One line of configuration, but it wouldn't stop injected code where it matters most.
- **Hashes for everything.** The inline page data changes whenever a stored page is refreshed, so the header can't list it.
