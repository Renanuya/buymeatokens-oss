# AI usage, milestones and funding goals

Creators manage these under Dashboard → Milestones and Dashboard → AI usage. Nothing shows on the public page until
it is published: AI usage has one switch, each milestone and the funding goal have their own.

## Four numbers that are never mixed

| On the page | Where it comes from |
|---|---|
| Support received / raised | Confirmed rows in `donations`, net of refunds, live mode once the page is live |
| Budget | What the creator plans to spend on AI that month |
| Expenses reported | `ai_usage_records`, typed in by the creator |
| Independently verified | Records with `api_verified`. Nothing writes that status yet |

## Verification

Every record is `self_reported`. Attaching an invoice doesn't change that, because nobody reviews it.
`document_supported` needs a review step first, and `api_verified` needs a provider integration that fetches the
figures itself. Editing a record always returns it to `self_reported`.

## Limits

- Funding targets and budgets are in US dollars, like payments. Expenses can also be in EUR, GBP or TRY and are
  never converted, so only dollar expenses count against the budget.
- 500 expense records and 50 milestones per creator. Documents up to 800 KB, covers up to 500 KB, both kept in the
  database like profile photos.
- The token goal (`users.goal_units`) is unchanged and independent of the dollar funding goal.
