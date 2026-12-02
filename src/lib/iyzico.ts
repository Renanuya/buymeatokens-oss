import { createHmac, randomInt } from "node:crypto";
import { LINK_IMAGE_BASE64 } from "./iyzico-link-image";
import { toCents } from "./paypal";
import { redactSecrets } from "./redact";

/**
 * Minimal iyzico Link client. Every call uses the *creator's* API key pair, so money always lands in the creator's own
 * iyzico account. Each support is one single-use link priced in USD; iyzico collects the buyer's details on its own
 * page, so none are passed through here. Whether a link was paid is read back from iyzico, never from the browser.
 */

export class IyzicoApiError extends Error {
  readonly status: number;
  readonly code?: string;

  /** The message can end up in logs and on screen, so anything shaped like a credential is blanked out. */
  constructor(message: string, status: number, code?: string) {
    super(redactSecrets(message));
    this.name = "IyzicoApiError";
    this.status = status;
    this.code = code;
  }
}

export type IyzicoCredentials = { apiKey: string; secretKey: string };

type Envelope<T> = { status?: string; errorCode?: string; errorMessage?: string; data?: T };

export type IyzicoLink = { token: string; url: string };

export type IyzicoLinkDetail = {
  conversationId: string | null;
  price: string | null;
  currencyCode: string | null;
  soldCount: number;
  productStatus: string | null;
};

const LIVE_URL = "https://api.iyzipay.com";
const TIMEOUT_MS = 15_000;
const KEY_SHAPE = /^[A-Za-z0-9_-]{16,128}$/;

function baseUrl(): string {
  return process.env.IYZICO_BASE_URL || LIVE_URL;
}

/** The Authorization header (IYZWSv2): an HMAC-SHA256 over randomKey + path (no query) + body, inside a base64 string. */
export function iyzicoAuthorization(creds: IyzicoCredentials, randomKey: string, uriPath: string, body = ""): string {
  const signature = createHmac("sha256", creds.secretKey).update(randomKey + uriPath + body).digest("hex");
  const packed = `apiKey:${creds.apiKey}&randomKey:${randomKey}&signature:${signature}`;
  return `IYZWSv2 ${Buffer.from(packed).toString("base64")}`;
}

/** A message for the creator when the two keys can't be right, or null when they look fine. */
export function credentialsError(apiKey: string, secretKey: string): string | null {
  if (!apiKey || !secretKey) return "Enter both your API key and your secret key.";
  if (!KEY_SHAPE.test(apiKey) || !KEY_SHAPE.test(secretKey)) {
    return "Those don't look like iyzico keys. Copy them again from your merchant panel, without spaces.";
  }
  if (apiKey.startsWith("sandbox-") && !process.env.IYZICO_BASE_URL) {
    return "These are sandbox keys. Use the live API key and secret key from your iyzico merchant panel.";
  }
  return null;
}

/** What is stored encrypted: both keys as one JSON value. */
export function encodeCredentials(creds: IyzicoCredentials): string {
  return JSON.stringify({ apiKey: creds.apiKey, secretKey: creds.secretKey });
}

export function decodeCredentials(plain: string): IyzicoCredentials | null {
  try {
    const parsed = JSON.parse(plain) as Partial<IyzicoCredentials> | null;
    if (typeof parsed?.apiKey !== "string" || typeof parsed.secretKey !== "string") return null;
    return { apiKey: parsed.apiKey, secretKey: parsed.secretKey };
  } catch {
    return null;
  }
}

/** The only part of a saved key the interface shows: the last four characters of the API key. */
export function apiKeyLast4(apiKey: string): string {
  return apiKey.slice(-4);
}

async function iyzicoFetch<T>(
  creds: IyzicoCredentials,
  method: "GET" | "POST" | "PATCH",
  path: string,
  payload?: object,
): Promise<Envelope<T>> {
  const body = payload ? JSON.stringify(payload) : "";
  const randomKey = `${Date.now()}${String(randomInt(1_000_000_000)).padStart(9, "0")}`;
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: iyzicoAuthorization(creds, randomKey, path, body),
      "x-iyzi-rnd": randomKey,
      "Content-Type": "application/json",
    },
    body: body || undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !data || data.status !== "success") {
    throw new IyzicoApiError(data?.errorMessage ?? `iyzico request failed (${res.status})`, res.status, data?.errorCode);
  }
  return data;
}

/** Creates the single-use link a supporter pays on. The donation id travels as iyzico's conversationId. */
export async function createDonationLink(
  creds: IyzicoCredentials,
  input: { donationId: string; creatorName: string; units: number; amountCents: number },
): Promise<IyzicoLink> {
  const res = await iyzicoFetch<{ token?: string; url?: string }>(creds, "POST", "/v2/iyzilink/products", {
    conversationId: input.donationId,
    locale: "en",
    name: `${input.units}M AI tokens for ${input.creatorName}`.slice(0, 80),
    description: "Support via buymeatokens.com",
    price: (input.amountCents / 100).toFixed(2),
    currencyCode: "USD",
    encodedImageFile: LINK_IMAGE_BASE64,
    addressIgnorable: true,
    installmentRequested: false,
    stockEnabled: true,
    stockCount: 1,
  });
  const { token, url } = res.data ?? {};
  if (!token || !url || !url.startsWith("https://")) throw new IyzicoApiError("iyzico returned no payment link", 502);
  return { token, url };
}

export async function retrieveLink(creds: IyzicoCredentials, token: string): Promise<IyzicoLinkDetail> {
  const res = await iyzicoFetch<Record<string, unknown>>(creds, "GET", `/v2/iyzilink/products/${encodeURIComponent(token)}`);
  const d = res.data ?? {};
  const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : null);
  return {
    conversationId: text(d.conversationId),
    price: text(d.price),
    currencyCode: text(d.currencyCode),
    soldCount: typeof d.soldCount === "number" ? d.soldCount : 0,
    productStatus: text(d.productStatus),
  };
}

/** Stops a link from being paid. Used when a pending support is given up on. */
export async function closeLink(creds: IyzicoCredentials, token: string): Promise<void> {
  await iyzicoFetch(creds, "PATCH", `/v2/iyzilink/products/${encodeURIComponent(token)}/status/PASSIVE`);
}

/** Proves the keys work, and that iyzico Link is on for the account, without creating anything. */
export async function verifyCredentials(creds: IyzicoCredentials): Promise<void> {
  await iyzicoFetch(creds, "GET", "/v2/iyzilink/products");
}

export type LinkVerdict = "paid" | "unpaid" | "mismatch";

/**
 * Whether a link counts as the payment for this donation: it must be for exactly this amount in USD, and sold. A link
 * that doesn't match the donation never counts, whatever its sales say.
 */
export function judgeLink(link: IyzicoLinkDetail, donation: { id: string; amountCents: number }): LinkVerdict {
  if (link.conversationId !== null && link.conversationId !== donation.id) return "mismatch";
  if (link.currencyCode !== "USD" || toCents(link.price) !== donation.amountCents) return "mismatch";
  return link.soldCount >= 1 ? "paid" : "unpaid";
}
