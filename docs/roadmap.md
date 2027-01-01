# The roadmap page

[buymeatokens.com/roadmap](https://buymeatokens.com/roadmap) shows this repository's GitHub issues. Nobody edits it:
open an issue and it's on the page, merge the pull request that fixes it and it moves to *Shipped*. The page refreshes
every five minutes (`src/lib/roadmap.ts`, `src/app/roadmap`).

## What goes where

| Tab | Shows |
|---|---|
| *Planned* | Open issues |
| *In progress* | Open issues with an open pull request that closes them, or with someone assigned |
| *Shipped* | Issues **closed as completed**, by month. Closed as *not planned* or *duplicate*, they disappear. |

A pull request closes an issue when its title or description says so the way GitHub reads it: `Fixes #12`, `Closes #12`
or `Resolves #12`, with the word in front of each number. "Part of #12" doesn't count. GitHub closes the issue by itself
when the pull request is merged; the site never writes to GitHub. The row shows the pull request's number.

So, day to day:

- **Working on something without a pull request yet?** Assign the issue.
- **Shipped without a pull request?** Close its issue as completed.
- **Not going to happen?** Close it as not planned.

### Issues from outside the project

Anyone can open an issue on a public repository, so one from somebody who isn't the owner, a member or a collaborator
stays off the page **until a maintainer labels it**. `type: bug`, `type: feature`, `area: translations` and
`status: needs triage` don't count: the issue forms add those by themselves. Any other `area:` label or `status: accepted` does. If a form gets another label,
add it to `TEMPLATE_LABELS` in `src/lib/roadmap.ts` (a test reminds you).

Titles are always shown as plain text and cut when they are long. The writer can still change the title later, so take
the labels off again if somebody misuses it.

## Labels

| Label | On the page |
|---|---|
| `type: feature` | *New features* |
| `type: bug`, `type: security` | *Fixes* |
| `type: chore`, `type: docs` | *Behind the scenes*, last, and folded on the *Planned* tab |
| None of these | *Improvements* |
| `area: …` | The filter: `AREAS` in `src/lib/roadmap.ts` turns the label into a word visitors know. Without one it's *Other*. |
| `roadmap` | A big milestone, at the top. Keep these few. |
| `roadmap: now` | The milestone that comes first |

A new `area:` label needs a line in `AREAS`; until then its issues are under *Other*.

## Milestones

A milestone is one row that opens to a summary, its parts and its links. All of that can come from a hidden block
anywhere in the issue. GitHub doesn't show HTML comments, so the issue reads normally. Every line is optional:

```markdown
<!-- roadmap
title: Explore a pooled payment system.
summary: Work on a system that pools support payments for creators who prefer not to set up their own accounts.
order: 10
link: Open your analytics | /dashboard/analytics
periods: Daily, Weekly, Monthly, Lifetime
-->
```

| Key | Meaning | When left out |
|---|---|---|
| `title` | The row's title | The issue title |
| `summary` | One or two sentences | The issue's first paragraph |
| `order` | Lower comes first | After every milestone that has an order, by issue number |
| `link` | `Label \| URL`, repeatable. Site paths (`/terms`) or `https://` only | Only the link to the issue |
| `periods` | A short line of words | None |

`category`, `icon`, `icons` and `layout` belonged to the old cards. They do nothing now and can stay where they are.

The parts are the issue's task list: `- [ ] **Title** — detail`, `- [ ] Title: detail` or just `- [ ] Title`. A ticked
box shows as done. The block and the task list are read only when the issue was written by the team.

## Requests to GitHub

GitHub lists pull requests together with issues, so two lists are enough: everything open, and what changed last among
the closed. They come in pages of 100. A refresh takes three requests today and never more than five: up to four pages
of open issues and pull requests, then one or two of closed ones. When there is more, the page ends with a link to GitHub.

It works without a token. GitHub then allows 60 requests an hour per address, shared with everything else the site asks;
the optional `GITHUB_TOKEN` raises that to 5,000.

Each tab and filter has its own address (`/roadmap/shipped`, `/roadmap/planned/payments`). They are all built ahead and
share the same cached answers; pages that refresh at the same moment share one load.

## When GitHub doesn't answer

If a refresh fails, the site keeps serving the last page that worked. If GitHub is unreachable while the site is being
built, the page links to the issues until the next refresh.

If a refresh fails, the admin alert and server error include the failing list and page, whether the request used a token,
and the HTTP status with numeric rate-limit/reset/retry headers, or a network, timeout or response-format reason.
No token, response body or raw network error is logged. A `403`/`429` with `x-ratelimit-remaining=0` indicates the
API limit; configure the optional `GITHUB_TOKEN` in the deployment to increase the anonymous allowance. A failed
refresh still preserves the last good page rather than replacing it with empty content.
