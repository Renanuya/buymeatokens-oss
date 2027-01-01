import { redactSecrets } from "./redact";

/**
 * Minimal Stripe REST client. Every call uses the *creator's* restricted key,
 * so money always lands in the creator's own Stripe account.
 * Required restricted-key permission: Checkout Sessions -> Write.
 * Optional: Charges and Refunds -> Read, so refunds made in Stripe come off the creator's totals.
 */

export class StripeApiError extends Error {
  readonly status: number;
  readonly code?: string;

  /** The message can end up in logs and on screen, so anything shaped like a key is blanked out. */
  constructor(message: string, status: number, code?: string) {
    super(redactSecrets(message));
    this.name = "StripeApiError";
    this.status = status;
    this.code = code;
  }
}

type Scalar = string | number | boolean | null | undefined;
type Params = { [key: string]: Scalar | Params | Params[] };

function encode(params: Params, prefix = "", out = new URLSearchParams()): URLSearchParams {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) value.forEach((item, i) => encode(item, `${name}[${i}]`, out));
    else if (typeof value === "object") encode(value, name, out);
    else out.append(name, String(value));
  }
  return out;
}

/**
 * Every request pins this API version so a creator's account default cannot
 * change how a checkout works. Move it only together with the changelog review
 * in docs/payments.md.
 */
export const STRIPE_API_VERSION = "2026-12-16.endive";

/** A Stripe call that hangs must not hold a page (or the cron) forever. */
const STRIPE_TIMEOUT_MS = 15_000;

async function stripeFetch<T>(
  key: string,
  method: "GET" | "POST",
  path: string,
  params?: Params,
  signal?: AbortSignal,
): Promise<T> {
  const body = params ? encode(params).toString() : "";
  const url = `https://api.stripe.com/v1${path}${method === "GET" && body ? `?${body}` : ""}`;
  const timeout = AbortSignal.timeout(STRIPE_TIMEOUT_MS);
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": STRIPE_API_VERSION,
    },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const data = (await res.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
  if (!res.ok) {
    throw new StripeApiError(data?.error?.message ?? `Stripe request failed (${res.status})`, res.status, data?.error?.code);
  }
  // Not a StripeApiError: Stripe didn't reject anything, so callers treat it as Stripe being unreachable.
  if (!data) throw new Error(`Stripe sent a response we couldn't read (${res.status})`);
  return data as T;
}

export type CheckoutSession = {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired" | null;
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
  payment_intent?: string | null;
};

type Refund = { amount: number; currency: string; status: string | null };

/** Stripe refused the key itself (revoked) or what it asked for (a permission it doesn't have). */
export function keyRefused(error: unknown): boolean {
  return error instanceof StripeApiError && (error.status === 401 || error.status === 403 || /permission/i.test(error.message));
}

/** The only part of a saved key the interface shows: its last four characters. */
export function keyLast4(key: string): string {
  return key.slice(-4);
}

export function keyMode(key: string): "test" | "live" | null {
  if (/^rk_test_[A-Za-z0-9]+$/.test(key)) return "test";
  if (/^rk_live_[A-Za-z0-9]+$/.test(key)) return "live";
  return null;
}

export function createDonationCheckout(
  key: string,
  input: {
    donationId: string;
    creatorUsername: string;
    creatorName: string;
    unitPriceCents: number;
    units: number;
    appUrl: string;
  },
) {
  return stripeFetch<CheckoutSession>(key, "POST", "/checkout/sessions", {
    mode: "payment",
    // "pay", not "donate": support through buymeatokens is not presented as a donation.
    submit_type: "pay",
    line_items: [
      {
        quantity: input.units,
        price_data: {
          currency: "usd",
          unit_amount: input.unitPriceCents,
          product_data: {
            name: `1M AI tokens for ${input.creatorName}`.slice(0, 250),
            description: "Support via buymeatokens.com",
          },
        },
      },
    ],
    success_url: `${input.appUrl}/${input.creatorUsername}/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.appUrl}/${input.creatorUsername}`,
    metadata: { platform: "buymeatokens", donation_id: input.donationId },
  });
}

export function retrieveCheckoutSession(key: string, sessionId: string, signal?: AbortSignal) {
  return stripeFetch<CheckoutSession>(key, "GET", `/checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, signal);
}

/**
 * How many cents of a payment went back, by its refunds. We ask for refunds rather than the charge, which the same
 * permission would show, because a charge also holds the supporter's email and card details.
 * A refund that failed or was canceled left the money with the creator.
 */
export async function refundedCents(key: string, paymentIntent: string, signal?: AbortSignal): Promise<number> {
  const { data } = await stripeFetch<{ data: Refund[] }>(key, "GET", "/refunds", { payment_intent: paymentIntent, limit: 100 }, signal);
  const back = data.filter((r) => r.status === "succeeded" || r.status === "pending");
  const other = back.find((r) => r.currency !== "usd");
  if (other) throw new Error(`Stripe reported a refund in ${other.currency}, not usd`);
  return back.reduce((sum, r) => sum + r.amount, 0);
}

/** Whether the key may read refunds. Throws when Stripe can't be reached. */
export async function canReadRefunds(key: string, signal?: AbortSignal): Promise<boolean> {
  try {
    await stripeFetch(key, "GET", "/refunds", { limit: 1 }, signal);
    return true;
  } catch (error) {
    if (keyRefused(error)) return false;
    throw error;
  }
}

/**
 * Proves the key can do exactly what we need: create (and expire) a Checkout Session.
 * Leaves nothing behind except an expired session in the creator's dashboard.
 */
export async function verifyRestrictedKey(key: string, appUrl: string) {
  const session = await stripeFetch<CheckoutSession>(key, "POST", "/checkout/sessions", {
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: { currency: "usd", unit_amount: 100, product_data: { name: "buymeatokens connection check" } },
      },
    ],
    success_url: `${appUrl}/`,
    metadata: { platform: "buymeatokens", purpose: "key_check" },
  });
  await stripeFetch(key, "POST", `/checkout/sessions/${session.id}/expire`).catch(() => undefined);
}
