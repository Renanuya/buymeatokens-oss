import { publicUsage } from "./ai-usage";
import { getFundingGoal, raisedBetween, raisedForGoal } from "./funding";
import { listMilestones } from "./milestones";
import { pageMode } from "./page-mode";
import { nextMonth } from "./transparency-input";
import type { User } from "./users";

async function publicFunding(creator: User) {
  const goal = await getFundingGoal(creator.id);
  if (!goal?.isPublic) return null;
  return { goal, raised: await raisedForGoal(creator.id, pageMode(creator), goal) };
}

async function usageWithSupport(creator: User, now: number) {
  const usage = await publicUsage(creator.id, now);
  if (!usage) return null;
  // Dollar totals leave the server only when there is a monthly goal to compare them with.
  const receivedCents =
    usage.goalCents === null ? 0 : (await raisedBetween(creator.id, pageMode(creator), usage.month, nextMonth(usage.month))).cents;
  return { ...usage, receivedCents };
}

/** Everything the creator has published beyond the page itself. */
export async function loadTransparency(creator: User, now = Date.now()) {
  const [funding, milestones, usage] = await Promise.all([
    publicFunding(creator),
    listMilestones(creator.id, { publicOnly: true }),
    usageWithSupport(creator, now),
  ]);
  return { funding, milestones, usage };
}

export type PublicTransparency = Awaited<ReturnType<typeof loadTransparency>>;
