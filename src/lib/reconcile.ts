import { decrypt } from "./crypto";
import { reportError } from "./ops";
import {
  claimRefundCheck,
  expireStale,
  listExpiredUnconfirmed,
  listPending,
  listRefundsDue,
  markPaid,
  markStripeChecked,
  markStripeClosed,
  setStripePaymentIntent,
  setStripeRefunded,
  type Donation,
} from "./donations";
import { StripeApiError, keyRefused, refundedCents, retrieveCheckoutSession } from "./stripe";
import { getUserById, setStripeRefundsDenied, type User } from "./users";

const WINDOW_MS = 48 * 60 * 60 * 1000;
/** How far back the daily pass still asks about checkouts that expired unconfirmed, and how often each. */
export const RECOVERY_MS = 30 * 24 * 60 * 60 * 1000;
const RECHECK_MS = 23 * 60 * 60 * 1000;
/** How long after a payment we keep asking about refunds, and how often each when the creator opens the dashboard. */
const REFUND_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
const REFUND_VISIT_MS = 60 * 60 * 1000;

/** Asks Stripe (with the creator's key) whether a pending, or expired but unconfirmed, donation was paid. */
export async function syncDonation(
  donation: Donation,
  creator: User,
  signal?: AbortSignal,
): Promise<Donation["status"]> {
  if ((donation.status !== "pending" && donation.status !== "expired") || !donation.stripeSessionId) return donation.status;
  // Before anything can fail, so one that keeps failing waits its turn instead of blocking the others.
  await markStripeChecked(donation.id);
  // A different key/mode can't see this session; it will expire on its own.
  if (!creator.stripeKeyEnc || creator.stripeMode !== donation.stripeMode) return donation.status;

  const session = await retrieveCheckoutSession(decrypt(creator.stripeKeyEnc), donation.stripeSessionId, signal);
  if (session.metadata?.donation_id !== donation.id) return donation.status;

  if (session.payment_status === "paid") {
    await markPaid(donation.id, session.payment_intent ?? null);
    return "paid";
  }
  if (session.status === "expired") {
    await markStripeClosed(donation.id);
    return "expired";
  }
  return donation.status;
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
  const pending = [
    ...(await listPending(null, Date.now() - WINDOW_MS, limit)),
    ...(await listExpiredUnconfirmed(Date.now() - RECOVERY_MS, Date.now() - RECHECK_MS, limit)),
  ];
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

/** Asks Stripe how much of one payment went back. Returns false when the creator's key may not read refunds. */
async function checkRefunds(donation: Donation, creator: User, signal: AbortSignal): Promise<boolean> {
  const keyEnc = creator.stripeKeyEnc;
  if (!keyEnc) return true;
  // Claimed before anything can fail, so one that keeps failing waits its turn, and two passes don't both ask.
  const claim = Date.now();
  if (!(await claimRefundCheck(donation.id, donation.refundCheckedAt, claim))) return true;
  try {
    const key = decrypt(keyEnc);
    let paymentIntent = donation.stripePaymentIntent;
    if (!paymentIntent) {
      // Confirmed before we kept it.
      const session = await retrieveCheckoutSession(key, donation.stripeSessionId!, signal);
      if (session.metadata?.donation_id !== donation.id || !session.payment_intent) return true;
      paymentIntent = session.payment_intent;
      await setStripePaymentIntent(donation.id, paymentIntent);
    }
    const cents = await refundedCents(key, paymentIntent, signal);
    await setStripeRefunded(donation.id, cents, claim);
    if (creator.stripeRefundsDeniedAt !== null) await setStripeRefundsDenied(creator.id, keyEnc, null);
    return true;
  } catch (error) {
    // Not asked after all: it keeps its place for when the key can, or when there is time.
    if (signal.aborted || keyRefused(error)) await claimRefundCheck(donation.id, claim, donation.refundCheckedAt);
    if (!signal.aborted && keyRefused(error)) {
      await setStripeRefundsDenied(creator.id, keyEnc, claim);
      return false;
    }
    // The key belongs to another Stripe account now, which doesn't know this payment.
    if (error instanceof StripeApiError && error.code === "resource_missing") return true;
    throw error;
  }
}

/**
 * Takes refunds made in Stripe off the support they belong to, until `signal` aborts. `creator = null` is the daily pass
 * over everyone. A key without permission to read refunds is asked once a day, and its payments keep counting.
 */
export async function syncRefunds(creator: User | null, signal: AbortSignal, limit = creator ? 20 : 200): Promise<number> {
  const now = Date.now();
  const due = await listRefundsDue(creator?.id ?? null, {
    paidSince: now - REFUND_WINDOW_MS,
    checkedBefore: now - (creator ? REFUND_VISIT_MS : RECHECK_MS),
    deniedBefore: now - RECHECK_MS,
    limit,
  });
  const creators = new Map<string, User | null>(creator ? [[creator.id, creator]] : []);
  let checked = 0;
  for (const donation of due) {
    if (signal.aborted) break;
    if (!creators.has(donation.creatorId)) creators.set(donation.creatorId, await getUserById(donation.creatorId));
    const owner = creators.get(donation.creatorId);
    if (!owner) continue;
    try {
      if (await checkRefunds(donation, owner, signal)) checked++;
      else creators.set(owner.id, null); // the same key gets the same answer for the rest
    } catch (error) {
      if (signal.aborted) break; // out of budget, not a Stripe problem
      await reportError("[stripe refunds]", donation.id, error);
    }
  }
  return checked;
}
