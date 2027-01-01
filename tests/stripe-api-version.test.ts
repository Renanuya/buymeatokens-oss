import { afterEach, describe, expect, it, vi } from "vitest";

import {
  STRIPE_API_VERSION,
  createDonationCheckout,
  retrieveCheckoutSession,
  verifyRestrictedKey,
} from "../src/lib/stripe";

const KEY = "rk_test_example";

type FetchArgs = [url: string | URL | Request, init?: RequestInit];

function mockFetch() {
  const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const href = String(url);
    if (href.endsWith("/expire")) {
      return Response.json({ id: "cs_test_1", status: "expired" });
    }
    if (href.includes("/checkout/sessions/")) {
      return Response.json({ id: "cs_test_1", status: "open" });
    }
    return Response.json({ id: "cs_test_1", url: "https://checkout.stripe.test/1", status: "open" });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock as unknown as ReturnType<typeof vi.fn<(url: string | URL | Request, init?: RequestInit) => Promise<Response>>>;
}

function sentVersion(fetchMock: { mock: { calls: FetchArgs[] } }, call: number) {
  const init = fetchMock.mock.calls[call][1];
  return (init?.headers as Record<string, string> | undefined)?.["Stripe-Version"];
}

afterEach(() => vi.unstubAllGlobals());

describe("Stripe API version pinning", () => {
  it("sends the pinned Stripe-Version when creating a Checkout Session", async () => {
    const fetchMock = mockFetch();
    await createDonationCheckout(KEY, {
      donationId: "d1",
      creatorUsername: "maker",
      creatorName: "Maker",
      unitPriceCents: 100,
      units: 1,
      appUrl: "https://example.test",
    });
    expect(STRIPE_API_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.[a-z]+$/);
    expect(sentVersion(fetchMock, 0)).toBe(STRIPE_API_VERSION);
  });

  it("sends the pinned Stripe-Version when reading a Checkout Session", async () => {
    const fetchMock = mockFetch();
    await retrieveCheckoutSession(KEY, "cs_test_1");
    expect(sentVersion(fetchMock, 0)).toBe(STRIPE_API_VERSION);
  });

  it("sends the pinned Stripe-Version when creating and expiring a key-check Checkout Session", async () => {
    const fetchMock = mockFetch();
    await verifyRestrictedKey(KEY, "https://example.test");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sentVersion(fetchMock, 0)).toBe(STRIPE_API_VERSION);
    expect(sentVersion(fetchMock, 1)).toBe(STRIPE_API_VERSION);
    expect(String(fetchMock.mock.calls[1][0])).toContain("/checkout/sessions/cs_test_1/expire");
  });
});
