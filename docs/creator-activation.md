# Creator activation contract

The server selector `getCreatorActivation(userId)` in `src/lib/creator-activation.ts` returns independent current
facts. Its caller must authorize access to the account first. It returns no credentials, email addresses or raw
payment notifications. It does not fetch providers, change public-page visibility, or redirect a user.

| Dimension | Meaning in this version |
| --- | --- |
| Page | A claimed username means published under today's routing. Core page completeness additionally needs display name, current consent and a project URL. An existing incomplete page stays online. |
| Payment | Configured methods and Stripe mode are facts about saved settings. Only live-mode Stripe or a saved PayPal/USDC destination counts as live configuration. Capability remains unknown: configuration and past payments do not prove current availability. |
| Distribution | Positive evidence must match the current creator handle. Negative evidence is limited to the inspected scope. Zero inspected repositories cannot establish absence. An unavailable check is distinct from a negative result. |
| First support | Confirmed/pending/unsuccessful reflect live-classified, live-mode stored payments. Confirmation does not require a prior README link. An unclassified historical record is unknown, not proof that no payment exists. |
| Cohort | Account classification, signup flow version and completion provenance are independent from all readiness dimensions. |

These are snapshots, not historical step events. `coreComplete` is the versioned page-field definition above,
not the legacy eight-screen completion flag and not verified payment capability. Do not silently substitute it
for a former completion metric. A repository observation date is not the installation date; an absent
`confirmedAt` is not replaced with checkout creation time. This is current confirmed support: reversals remove
payments from it. An event history is needed to answer when a creator first ever received support. `none_recorded`
means no eligible live records and no unclassified records, even if excluded test/internal records exist.

## Next-action rules

| Observed condition | Next action |
| --- | --- |
| Current consent missing | Consent first; `resumeAfterConsent` retains the otherwise required action |
| Name/address missing | Name |
| Project missing | Project |
| No live-configured method | Payment |
| No positively verified repository link | Distribution (check/recovery is needed for unknown/unavailable evidence) |
| All of the above present | None |

First-support state does not gate any of these transitions. Saving a payment destination never sets capability
to verified. Optional descriptions, goals and social links do not block core page completeness. The existing
`resumePath` and step access rules are unchanged; #181 will consume this contract for navigation/persistence.

## Provenance and rollout

- New auth-created accounts record `setup_flow_version = guided-v1`. Normal GitHub signups are classified live;
  development auth is test. Repeated sign-in does not reclassify an account or rewrite its signup flow version.
- The first post-contract completion through `advanceSetup` records source `observed` and keeps the original
  completion timestamp on retries/concurrent requests. Finishing the eight steps can include skipped payment
  or project fields; inspect each independent dimension.
- Existing flow versions remain null and completion sources remain `unknown`, including records potentially
  produced by `guided-setup-existing-creators-v1`. That migration did not record its affected account IDs.
  Matching timestamps do not prove individual provenance. Do not infer observed completion or backfill dates.
- `legacy_backfill` is reserved for explicit provenance backed by an identified import/backfill, not a guess.
  Reopening an already completed account cannot relabel it observed.
- Existing account/transaction classifications default to `unknown`. There is deliberately no identity
  allowlist, heuristic backfill or update to an existing migration ledger ID. The schema only adds columns with
  idempotent statements; no one-time data migration is required.
- New payment writers mark Stripe test mode as test and normal live operations as live. Server callers can
  explicitly annotate an internal/synthetic operation with `activationCohort`; never accept this field from a
  supporter form. Demo seed accounts and transactions are explicitly test, including simulated live-mode money.
- Maintainers can annotate known internal/test accounts and transactions using their trusted operational
  process. Existing explicit annotations survive sign-in, payment confirmation/reversal and schema reapplication.
  Do not publish real account identities in fixtures or PRs.

Only `cohort.eligibleForLiveMetrics` accounts enter live metrics; filter test/internal/unknown transactions too.
Keep unknown/migrated cohorts separately visible. A flow version alone does not establish complete event
coverage or an eligible D1/D7 observation window. Event persistence (#177) and reporting (#178) add those
requirements. This selector makes no retrospective conversion or causal claims.

The richer scanner outcomes, inspected scope and freshness rules belong to #179. This version conservatively
maps its current generic failure to unavailable; it cannot distinguish inaccessible content from a rate limit.
Provider eligibility/capability evidence belongs to #183. Public URLs and payment processing are unchanged.
