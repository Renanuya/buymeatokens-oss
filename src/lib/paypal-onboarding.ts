const API = "https://api-m.paypal.com";
const PAYMENT_SCOPE = "https://uri.paypal.com/services/payments/payment/authcapture";

export function paypalPartnerConfig() {
  const clientId = process.env.PAYPAL_PARTNER_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_PARTNER_CLIENT_SECRET;
  const partnerId = process.env.PAYPAL_PARTNER_MERCHANT_ID;
  const attributionId = process.env.PAYPAL_PARTNER_ATTRIBUTION_ID;
  return clientId && clientSecret && partnerId && attributionId
    ? { clientId, clientSecret, partnerId, attributionId }
    : null;
}

type Partner = NonNullable<ReturnType<typeof paypalPartnerConfig>>;

function paypalFetch(path: string, request: RequestInit) {
  return fetch(`${API}${path}`, { ...request, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
}

async function partnerHeaders(partner: Partner) {
  const basic = Buffer.from(`${partner.clientId}:${partner.clientSecret}`).toString("base64");
  const response = await paypalFetch("/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!response.ok) throw new Error(`PayPal partner authentication failed (${response.status})`);
  const { access_token: token } = await response.json();
  if (typeof token !== "string" || !token) throw new Error("PayPal returned no partner access token");
  return { Authorization: `Bearer ${token}`, "PayPal-Partner-Attribution-Id": partner.attributionId };
}

export function isPaypalMerchantId(value: string | null): value is string {
  return value !== null && /^[A-Z0-9]{13}$/.test(value);
}

export async function createPaypalReferral(partner: Partner, trackingId: string, returnUrl: string): Promise<string> {
  const response = await paypalFetch("/v2/customer/partner-referrals", {
    method: "POST",
    headers: { ...(await partnerHeaders(partner)), "Content-Type": "application/json" },
    body: JSON.stringify({
      tracking_id: trackingId,
      partner_config_override: { return_url: returnUrl },
      operations: [{
        operation: "API_INTEGRATION",
        api_integration_preference: {
          rest_api_integration: {
            integration_method: "PAYPAL",
            integration_type: "THIRD_PARTY",
            third_party_details: { features: ["PAYMENT"] },
          },
        },
      }],
      products: ["EXPRESS_CHECKOUT"],
      legal_consents: [{ type: "SHARE_DATA_CONSENT", granted: true }],
    }),
  });
  if (!response.ok) throw new Error(`PayPal could not create a seller referral (${response.status})`);
  const { links } = await response.json() as { links?: { rel: string; href: string }[] };
  const href = links?.find((link) => link.rel === "action_url")?.href;
  const url = href ? new URL(href) : null;
  if (url?.origin !== "https://www.paypal.com" || url.username || url.password) {
    throw new Error("PayPal returned no valid onboarding URL");
  }
  return url.toString();
}

type SellerStatus = {
  merchant_id?: string;
  tracking_id?: string;
  payments_receivable?: boolean;
  primary_email_confirmed?: boolean;
  products?: { name?: string; status?: string }[];
  oauth_integrations?: { oauth_third_party?: { partner_client_id?: string; scopes?: string[] }[] }[];
};

/** A browser return only supplies candidates. The partner API proves the account, its referral and its readiness. */
export async function verifyPaypalSeller(partner: Partner, trackingId: string, merchantId: string): Promise<boolean> {
  const path = `/v1/customer/partners/${encodeURIComponent(partner.partnerId)}/merchant-integrations/${encodeURIComponent(merchantId)}`;
  const response = await paypalFetch(path, { headers: await partnerHeaders(partner) });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`PayPal seller verification failed (${response.status})`);
  const seller = await response.json() as SellerStatus;
  return seller.merchant_id === merchantId && seller.tracking_id === trackingId
    && seller.payments_receivable === true && seller.primary_email_confirmed === true
    && seller.products?.some((product) => product.name === "EXPRESS_CHECKOUT" && product.status === "ACTIVE") === true
    && seller.oauth_integrations?.some((integration) => integration.oauth_third_party?.some((grant) =>
      grant.partner_client_id === partner.clientId && grant.scopes?.includes(PAYMENT_SCOPE),
    )) === true;
}
