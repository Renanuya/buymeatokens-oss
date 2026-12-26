import { num, query } from "./db";
import { parseCents, parseDay, text, type Parsed } from "./transparency-input";
import type { StripeMode } from "./users";

const DAY_MS = 86_400_000;

export type FundingGoal = { targetCents: number; startsOn: number; endsOn: number | null; isPublic: boolean };

export function parseFundingForm(form: FormData): Parsed<FundingGoal> {
  const targetCents = parseCents(text(form, "target"));
  const startsOn = parseDay(text(form, "startsOn"));
  const endInput = text(form, "endsOn");
  const endsOn = endInput ? parseDay(endInput) : null;
  if (targetCents === null) return { error: "Enter a target in dollars, such as 500." };
  if (startsOn === null) return { error: "Choose a start date." };
  if (endInput && (endsOn === null || endsOn < startsOn)) return { error: "The end date can't be before the start date." };
  return { value: { targetCents, startsOn, endsOn, isPublic: form.get("isPublic") === "on" } };
}

export async function setFundingGoal(creatorId: string, goal: FundingGoal) {
  await query(
    `INSERT INTO project_funding_goals (creator_id, target_cents, starts_on, ends_on, is_public)
     VALUES (?, ?, ?, ?, ?::int = 1)
     ON CONFLICT (creator_id) DO UPDATE SET target_cents = excluded.target_cents, starts_on = excluded.starts_on,
       ends_on = excluded.ends_on, is_public = excluded.is_public`,
    [creatorId, goal.targetCents, goal.startsOn, goal.endsOn, Number(goal.isPublic)],
  );
}

export async function deleteFundingGoal(creatorId: string) {
  await query("DELETE FROM project_funding_goals WHERE creator_id = ?", [creatorId]);
}

export async function getFundingGoal(creatorId: string): Promise<FundingGoal | null> {
  const row = (await query("SELECT * FROM project_funding_goals WHERE creator_id = ?", [creatorId])).rows[0];
  if (!row) return null;
  return {
    targetCents: num(row.target_cents) ?? 0,
    startsOn: num(row.starts_on) ?? 0,
    endsOn: num(row.ends_on),
    isPublic: row.is_public === true,
  };
}

/** Confirmed support in [since, until). amount_cents is already net of refunds. */
export async function raisedBetween(creatorId: string, mode: StripeMode, since: number, until: number) {
  const row = (
    await query(
      `SELECT COALESCE(SUM(amount_cents), 0) AS cents, COUNT(*) AS supporters FROM donations
       WHERE creator_id = ? AND status = 'paid' AND stripe_mode = ? AND currency = 'usd'
         AND COALESCE(paid_at, created_at) >= ? AND COALESCE(paid_at, created_at) < ?`,
      [creatorId, mode, since, until],
    )
  ).rows[0];
  return { cents: num(row?.cents) ?? 0, supporters: num(row?.supporters) ?? 0 };
}

export function raisedForGoal(creatorId: string, mode: StripeMode, goal: FundingGoal) {
  // The end date is inclusive for the creator, so the window closes at the following midnight.
  const until = goal.endsOn === null ? Number.MAX_SAFE_INTEGER : goal.endsOn + DAY_MS;
  return raisedBetween(creatorId, mode, goal.startsOn, until);
}
