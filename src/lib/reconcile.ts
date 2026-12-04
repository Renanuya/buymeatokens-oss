import { decrypt } from "./crypto";
import { reportError } from "./ops";
import { expireStale, listPending, listStaleIyzico, markPaid, markStatus, type Donation } from "./donations";
import { closeLink, IyzicoApiError, judgeLink, retrieveLink } from "./iyzico";
import { readIyzicoCredentials } from "./payment-secrets";
import { retrieveCheckoutSession } from "./stripe";
import { getUserById, type User } from "./users";

const WINDOW_MS = 48 * 60 * 60 * 1000;
const IYZICO_ABANDON_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Asks iyzico (with the creator's keys) whether the link behind a pending donation was paid. With `stale` set the
 * donation is past the window: its link is closed so nothing can be paid later, then checked once more so a payment
 * that landed in between still counts, and only then is the donation given up on.
 */
async function syncIyzico(donation: Donation, creator: User, stale: boolean): Promise<Donation["status"]> {
  const token = donation.iyzicoLinkToken;
  if (!token) return donation.status;
  const creds = readIyzicoCredentials(creator.iyzicoKeyEnc);
  if (!creds) {
    if (!stale) return donation.status;
    await markStatus(donation.id, "expired");
    return "expired";
  }

  const verdict = judgeLink(await retrieveLink(creds, token), donation);
  if (verdict === "paid") {
    await markPaid(donation.id);
    return "paid";
  }
  if (verdict === "mismatch") await reportError("[reconcile]", donation.id, new Error("iyzico link does not match the donation"));
  if (!stale) return "pending";

  await closeLink(creds, token);
  if (judgeLink(await retrieveLink(creds, token), donation) === "paid") {
    await markPaid(donation.id);
    return "paid";
  }
  await markStatus(donation.id, "expired");
  return "expired";
}

/** A stale iyzico support that can't be settled (rejected keys, iyzico down) is retried, and dropped after two weeks. */
async function settleStaleIyzico(donation: Donation, creator: User) {
  try {
    await syncIyzico(donation, creator, true);
  } catch (error) {
    const rejected = error instanceof IyzicoApiError && (error.status === 401 || error.status === 403);
    if (rejected || Date.now() - donation.createdAt > IYZICO_ABANDON_MS) await markStatus(donation.id, "expired");
    await reportError("[reconcile]", donation.id, error);
  }
}

/** Asks Stripe (with the creator's key) whether a pending donation was paid. */
export async function syncDonation(donation: Donation, creator: User): Promise<Donation["status"]> {
  if (donation.status === "pending" && donation.iyzicoLinkToken) return syncIyzico(donation, creator, false);
  if (donation.status !== "pending" || !donation.stripeSessionId) return donation.status;
  // A different key/mode can't see this session; it will expire on its own.
  if (!creator.stripeKeyEnc || creator.stripeMode !== donation.stripeMode) return donation.status;

  const session = await retrieveCheckoutSession(decrypt(creator.stripeKeyEnc), donation.stripeSessionId);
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

export async function syncCreator(creator: User, limit = 20) {
  await expireStale(Date.now() - WINDOW_MS);
  for (const donation of await listStaleIyzico(creator.id, Date.now() - WINDOW_MS, limit)) {
    await settleStaleIyzico(donation, creator);
  }
  const pending = await listPending(creator.id, Date.now() - WINDOW_MS, limit);
  for (const donation of pending) {
    try {
      await syncDonation(donation, creator);
    } catch (error) {
      await reportError("[reconcile]", donation.id, error);
    }
  }
}

export async function syncAll(limit = 200) {
  await expireStale(Date.now() - WINDOW_MS);
  const creators = new Map<string, User | null>();
  for (const donation of await listStaleIyzico(null, Date.now() - WINDOW_MS, limit)) {
    if (!creators.has(donation.creatorId)) creators.set(donation.creatorId, await getUserById(donation.creatorId));
    const creator = creators.get(donation.creatorId);
    if (creator) await settleStaleIyzico(donation, creator);
  }
  const pending = await listPending(null, Date.now() - WINDOW_MS, limit);
  let paid = 0;
  for (const donation of pending) {
    if (!creators.has(donation.creatorId)) creators.set(donation.creatorId, await getUserById(donation.creatorId));
    const creator = creators.get(donation.creatorId);
    if (!creator) continue;
    try {
      if ((await syncDonation(donation, creator)) === "paid") paid++;
    } catch (error) {
      await reportError("[reconcile]", donation.id, error);
    }
  }
  return { checked: pending.length, paid };
}
