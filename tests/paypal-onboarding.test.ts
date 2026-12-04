import { afterEach, describe, expect, it, vi } from "vitest";
import { createPaypalReferral, verifyPaypalSeller } from "../src/lib/paypal-onboarding";

const partner = { clientId: "fixture-id", clientSecret: "fixture", partnerId: "PARTNER123456", attributionId: "fixture" };
const merchantId = "SELLERID12345";
const trackingId = "fixture-tracking";
const ready = {
  merchant_id: merchantId,
  tracking_id: trackingId,
  payments_receivable: true,
  primary_email_confirmed: true,
  products: [{ name: "EXPRESS_CHECKOUT", status: "ACTIVE" }],
  oauth_integrations: [{ oauth_third_party: [{
    partner_client_id: partner.clientId, scopes: ["https://uri.paypal.com/services/payments/payment/authcapture"],
  }] }],
};

function provider(result: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json({ access_token: "fixture-access" }))
    .mockResolvedValueOnce(result);
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("PayPal seller verification", () => {
  it("creates a tracked referral with payment-only access", async () => {
    const href = "https://www.paypal.com/webapps/merchantboarding/fixture";
    const fetch = provider(Response.json({ links: [{ rel: "action_url", href }] }, { status: 201 }));
    const returnUrl = "https://buymeatokens.com/api/paypal/onboarding/return";
    expect(await createPaypalReferral(partner, trackingId, returnUrl)).toBe(href);
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toMatchObject({
      tracking_id: trackingId,
      partner_config_override: { return_url: returnUrl },
      operations: [{ api_integration_preference: { rest_api_integration: { third_party_details: { features: ["PAYMENT"] } } } }],
    });
  });

  it("accepts the matching account after PayPal confirms payment readiness", async () => {
    provider(Response.json(ready));
    expect(await verifyPaypalSeller(partner, trackingId, merchantId)).toBe(true);
  });

  it.each([
    { tracking_id: "different-attempt" },
    { merchant_id: "ANOTHER123456" },
    { payments_receivable: false },
    { primary_email_confirmed: false },
    { products: [{ name: "EXPRESS_CHECKOUT", status: "PENDING" }] },
    { oauth_integrations: [{ oauth_third_party: [{ partner_client_id: "other-app", scopes: [] }] }] },
  ])("leaves an account pending if the provider returns %j", async (difference) => {
    provider(Response.json({ ...ready, ...difference }));
    expect(await verifyPaypalSeller(partner, trackingId, merchantId)).toBe(false);
  });

  it("distinguishes an unknown account from a temporary provider error", async () => {
    provider(new Response(null, { status: 404 }));
    expect(await verifyPaypalSeller(partner, trackingId, merchantId)).toBe(false);
    provider(new Response(null, { status: 503 }));
    await expect(verifyPaypalSeller(partner, trackingId, merchantId)).rejects.toThrow("503");
  });
});
