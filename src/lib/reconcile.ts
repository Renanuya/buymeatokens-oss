import { decrypt } from "./crypto";
import { reportError } from "./ops";
import { expireStale, listPending, markPaid, markStatus, type Donation } from "./donations";
import { retrieveCheckoutSession } from "./stripe";
import { getUserById, type User } from "./users";

const WINDOW_MS = 48 * 60 * 60 * 1000;

/** Asks Stripe (with the creator's key) whether a pending donation was paid. */
export async function syncDonation(
  donation: Donation,
  creator: User,
  signal?: AbortSignal,
): Promise<Donation["status"]> {
  if (donation.status !== "pending" || !donation.stripeSessionId) return donation.status;
  // A different key/mode can't see this session; it will expire on its own.
  if (!creator.stripeKeyEnc || creator.stripeMode !== donation.stripeMode) return donation.status;

  const session = await retrieveCheckoutSession(decrypt(creator.stripeKeyEnc), donation.stripeSessionId, signal);
  if (session.metadata?.donation_id !== donation.id) return donation.status;

  if (session.payment_status === "paid") {
    await markPaid(donation.id);
    return "paid";
  }
  if (session.status === "expired") {
    await markStatus(donation.id, "expired");
    return "expired";
  }
  return "pending";
}

/**
 * Checks a creator's pending Stripe donations one by one until `signal` aborts (the caller's time budget).
 * Whatever is left stays pending for the next call or the daily cron.
 */
export async function syncCreator(creator: User, signal: AbortSignal, limit = 20) {
  await expireStale(Date.now() - WINDOW_MS);
  const pending = await listPending(creator.id, Date.now() - WINDOW_MS, limit);
  for (const donation of pending) {
    if (signal.aborted) return;
    try {
      await syncDonation(donation, creator, signal);
    } catch (error) {
      if (signal.aborted) return; // out of budget, not a Stripe problem
      await reportError("[reconcile]", donation.id, error);
    }
  }
}

/** The cron pass over every creator, stopped by `signal` so the USDC re-check after it still gets time. */
export async function syncAll(signal: AbortSignal, limit = 200) {
  await expireStale(Date.now() - WINDOW_MS);
  const pending = await listPending(null, Date.now() - WINDOW_MS, limit);
  const creators = new Map<string, User | null>();
  let paid = 0;
  for (const donation of pending) {
    if (signal.aborted) break;
    if (!creators.has(donation.creatorId)) creators.set(donation.creatorId, await getUserById(donation.creatorId));
    const creator = creators.get(donation.creatorId);
    if (!creator) continue;
    try {
      if ((await syncDonation(donation, creator, signal)) === "paid") paid++;
    } catch (error) {
      if (signal.aborted) break; // out of budget, not a Stripe problem
      await reportError("[reconcile]", donation.id, error);
    }
  }
  return { checked: pending.length, paid };
}
