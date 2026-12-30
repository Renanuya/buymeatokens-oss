# 0004. Premium features, and lifetime free access for the first 1,000 creators

- Status: Proposed
- Date: 2026-12-30

## Context
Every creator page made during early access gets lifetime free access to all current and future creator features. That had
no number, only a switch (`EARLY_ACCESS_OPEN`). A creator's own look for their page ([#543](https://github.com/Renanuya/buymeatokens-oss/issues/543))
is the first feature that is meant to be paid for.

## Decision
- The first 1,000 creators to claim a page get lifetime free access (`EARLY_SUPPORTERS` in `config.ts`). The switch stays and
  can close it earlier. Everyone who already has it keeps it.
- A premium feature asks `hasPremium()` in `billing.ts`, on the server too. Today that means lifetime free access.
- An early supporter is told once, on opening Look for the first time, that it is normally paid and free for them.
- Nothing is sold yet. A creator without lifetime free access sees that the feature is premium and can't be had yet.
  The planned price that `/about` and the FAQ named ($1/month or $9/year after $5 of support) is gone from the site.

## Consequences
- The promise on `/about` now has a number, and stays true for everyone who has the benefit.
- Two pages made at the same moment can both take the last place. One too many is better than taking it back.
- When an account is deleted, its place is free again.
- Before the 1,000th creator somebody has to decide on a price and a way to pay (see
  [Access and pricing rules](../architecture.md#access-and-pricing-rules)). When it is full, set `EARLY_ACCESS_OPEN=false`
  so the site's wording says so.

## Alternatives considered
- **A payment screen now.** There are far fewer than 1,000 creators, so nobody could use it yet.
- **Premium for everyone until then.** It would have to be taken away from people later.
