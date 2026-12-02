import { createHmac } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// iyzico: the client signs requests correctly, a supporter's link is created and confirmed with iyzico's own answer,
// and a link that doesn't match the donation never counts. Keys stay encrypted and out of everything the browser gets.

process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.APP_URL = "https://buymeatokens.test";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, userId: "maker" }));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[] = []) => {
      let index = 0;
      const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { url });
  },
}));
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  return {
    getCurrentUser: async () => users.getUserById(mocks.userId),
    requireCreator: async () => (await users.getUserById(mocks.userId))!,
  };
});

import { SCHEMA, query } from "../src/lib/db";
import { encrypt } from "../src/lib/crypto";
import { startIyzico } from "../src/app/[username]/actions";
import { saveIyzicoKeysAction } from "../src/app/dashboard/actions";
import { GET as exportCsv } from "../src/app/api/creators/[username]/payments.csv/route";
import { expireStale } from "../src/lib/donations";
import { loadCreatorPage } from "../src/lib/creator-page-data";
import {
  IyzicoApiError,
  createDonationLink,
  credentialsError,
  encodeCredentials,
  iyzicoAuthorization,
  judgeLink,
  retrieveLink,
} from "../src/lib/iyzico";
import { readIyzicoCredentials, storedIyzicoKeyLast4 } from "../src/lib/payment-secrets";
import { syncCreator } from "../src/lib/reconcile";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { getUserById, hasPaymentMethod } from "../src/lib/users";

const API_KEY = "iyzico-test-api-key-0001";
const SECRET_KEY = "iyzico-test-secret-key-0001";
const CREDS = { apiKey: API_KEY, secretKey: SECRET_KEY };
// Assembled at runtime so secret scanners don't mistake it for a real key.
const STRIPE_LIKE = ["rk", "live", "51NotARealKeyJustShapedLikeOne9Zq7"].join("_");

const DAY = 86_400_000;
const NOW = Date.now();
const LINK_URL = "https://iyzi.link/abc123";

const fetchMock = vi.fn<typeof fetch>();

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const linkDetail = (overrides: Record<string, unknown> = {}) =>
  reply({
    status: "success",
    data: { conversationId: "don-1", price: "15.00", currencyCode: "USD", soldCount: 1, productStatus: "ACTIVE", ...overrides },
  });

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

/** The requests made so far, as "METHOD path". */
function calls(): string[] {
  return fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${new URL(String(url)).pathname}`);
}

async function addDonation(id = "don-1", ageMs = 0, amountCents = 1500) {
  await query(
    `INSERT INTO donations (id, creator_id, stripe_mode, units, amount_cents, supporter_name, message, status, method, iyzico_link_token, created_at)
     VALUES (?, 'maker', 'live', 3, ?, 'Ada', 'Thanks!', 'pending', 'iyzico', ?, ?)`,
    [id, amountCents, `tok-${id}`, NOW - ageMs],
  );
}

async function donation(id = "don-1") {
  const { rows } = await query("SELECT status, paid_at, iyzico_link_token FROM donations WHERE id = ?", [id]);
  return rows[0] as { status: string; paid_at: number | null; iyzico_link_token: string | null };
}

async function sync() {
  await syncCreator((await getUserById("maker"))!);
}

async function alerts(): Promise<string[]> {
  const { rows } = await query("SELECT tag FROM ops_events ORDER BY tag");
  return rows.map((r) => String((r as { tag: string }).tag));
}

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users CASCADE; TRUNCATE ops_events");
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, unit_price_cents, created_at, iyzico_key_enc,
                        terms_version, terms_accepted_at, age_confirmed_at)
     VALUES ('maker', 'github:1', 'maker', 'maker', 'Maker', 500, 1, ?, ?, 1, 1)`,
    [encrypt(encodeCredentials(CREDS)), TERMS_VERSION],
  );
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
afterAll(async () => mocks.db.close());

describe("the iyzico client", () => {
  it("signs with HMAC-SHA256 over randomKey + path + body, packed the way iyzico expects", () => {
    const header = iyzicoAuthorization(
      { apiKey: "test-api-key", secretKey: "test-secret-key" },
      "1722246017090",
      "/v2/iyzilink/products",
      '{"price":"5.00"}',
    );
    expect(header).toBe(
      "IYZWSv2 YXBpS2V5OnRlc3QtYXBpLWtleSZyYW5kb21LZXk6MTcyMjI0NjAxNzA5MCZzaWduYXR1cmU6NTE1ODk5NDg2NjYzZWU0NDU5ZjA4MjI0OWVhYWRkMGFkNGZmOWZmZTJkZTEwZTIzMTgwNjI4N2UzZmIyN2YwMA==",
    );
  });

  it("creates a single-use USD link for exactly the donation's amount", async () => {
    fetchMock.mockResolvedValue(reply({ status: "success", data: { token: "tok-1", url: LINK_URL } }));

    const link = await createDonationLink(CREDS, { donationId: "don-1", creatorName: "Maker", units: 3, amountCents: 1500 });

    expect(link).toEqual({ token: "tok-1", url: LINK_URL });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.iyzipay.com/v2/iyzilink/products");
    expect(init?.method).toBe("POST");
    const body = String(init?.body);
    expect(JSON.parse(body)).toMatchObject({
      conversationId: "don-1",
      price: "15.00",
      currencyCode: "USD",
      stockEnabled: true,
      stockCount: 1,
      addressIgnorable: true,
    });

    const headers = init?.headers as Record<string, string>;
    const packed = Buffer.from(headers.Authorization.replace("IYZWSv2 ", ""), "base64").toString();
    const parts = /^apiKey:(.+)&randomKey:(\d+)&signature:([0-9a-f]{64})$/.exec(packed);
    expect(parts?.[1]).toBe(API_KEY);
    expect(parts?.[2]).toBe(headers["x-iyzi-rnd"]);
    expect(parts?.[3]).toBe(createHmac("sha256", SECRET_KEY).update(`${parts?.[2]}/v2/iyzilink/products${body}`).digest("hex"));
    expect(packed).not.toContain(SECRET_KEY);
  });

  it("refuses a link address that isn't https, and an answer without a link", async () => {
    fetchMock.mockResolvedValue(reply({ status: "success", data: { token: "t", url: "http://iyzi.link/x" } }));
    await expect(createDonationLink(CREDS, { donationId: "d", creatorName: "M", units: 1, amountCents: 500 })).rejects.toThrow(
      "no payment link",
    );
    fetchMock.mockResolvedValue(reply({ status: "success", data: {} }));
    await expect(createDonationLink(CREDS, { donationId: "d", creatorName: "M", units: 1, amountCents: 500 })).rejects.toThrow(
      "no payment link",
    );
  });

  it("turns iyzico's failures into errors that never echo a key", async () => {
    fetchMock.mockResolvedValue(reply({ status: "failure", errorCode: "5", errorMessage: `Bad key ${STRIPE_LIKE}` }, 200));
    const error = await retrieveLink(CREDS, "tok-1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IyzicoApiError);
    expect((error as IyzicoApiError).message).toBe("Bad key [redacted]");
    expect((error as IyzicoApiError).code).toBe("5");

    fetchMock.mockResolvedValue(reply({}, 401));
    await expect(retrieveLink(CREDS, "tok-1")).rejects.toMatchObject({ status: 401 });
  });

  it("reads a link back without trusting its shape", async () => {
    fetchMock.mockResolvedValue(linkDetail({ price: 15, soldCount: "1" }));
    expect(await retrieveLink(CREDS, "tok/1")).toEqual({
      conversationId: "don-1",
      price: "15",
      currencyCode: "USD",
      soldCount: 0,
      productStatus: "ACTIVE",
    });
    expect(calls()).toEqual(["GET /v2/iyzilink/products/tok%2F1"]);
  });

  it("only counts a sold link for exactly this amount, in USD", () => {
    const d = { id: "don-1", amountCents: 1500 };
    const link = { conversationId: "don-1", price: "15.00", currencyCode: "USD", soldCount: 1, productStatus: "ACTIVE" };
    expect(judgeLink(link, d)).toBe("paid");
    expect(judgeLink({ ...link, price: "15" }, d)).toBe("paid");
    expect(judgeLink({ ...link, conversationId: null }, d)).toBe("paid");
    expect(judgeLink({ ...link, soldCount: 0 }, d)).toBe("unpaid");
    expect(judgeLink({ ...link, price: "14.99" }, d)).toBe("mismatch");
    expect(judgeLink({ ...link, price: null }, d)).toBe("mismatch");
    expect(judgeLink({ ...link, currencyCode: "TRY" }, d)).toBe("mismatch");
    expect(judgeLink({ ...link, conversationId: "other" }, d)).toBe("mismatch");
  });

  it("checks key shape, and refuses sandbox keys", () => {
    expect(credentialsError(API_KEY, SECRET_KEY)).toBeNull();
    expect(credentialsError("", SECRET_KEY)).toMatch(/both/);
    expect(credentialsError("short", "short")).toMatch(/don't look like iyzico keys/);
    expect(credentialsError(`${API_KEY} x`, SECRET_KEY)).toMatch(/don't look like iyzico keys/);
    expect(credentialsError("sandbox-abcdefghijklmnop", SECRET_KEY)).toMatch(/sandbox keys/);
  });
});

describe("supporting through iyzico", () => {
  const supportForm = () => form({ username: "maker", units: "3", name: "Ada", message: "hi" });

  it("creates the link, remembers its token and sends the supporter to it", async () => {
    fetchMock.mockResolvedValue(reply({ status: "success", data: { token: "tok-new", url: LINK_URL } }));

    await expect(startIyzico(supportForm())).rejects.toMatchObject({ url: LINK_URL });

    const { rows } = await query("SELECT * FROM donations");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ method: "iyzico", status: "pending", amount_cents: 1500, units: 3, iyzico_link_token: "tok-new" });
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sent.conversationId).toBe(String(rows[0].id));
  });

  it("fails the donation and says so when iyzico can't make a link", async () => {
    fetchMock.mockResolvedValue(reply({ status: "failure", errorMessage: "nope" }));

    await expect(startIyzico(supportForm())).rejects.toMatchObject({ url: "/maker?error=checkout" });

    expect((await query("SELECT status, iyzico_link_token FROM donations")).rows).toEqual([
      { status: "failed", iyzico_link_token: null },
    ]);
    expect(await alerts()).toContain("[checkout]");
  });

  it("sends the supporter back to the page when the creator has no keys", async () => {
    await query("UPDATE users SET iyzico_key_enc = NULL");
    await expect(startIyzico(supportForm())).rejects.toMatchObject({ url: "/maker?error=setup" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops creating links once too many are waiting to be paid", async () => {
    for (let i = 0; i < 25; i++) await addDonation(`wait-${i}`);

    await expect(startIyzico(supportForm())).rejects.toMatchObject({ url: "/maker?error=checkout" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect((await query("SELECT id FROM donations")).rows).toHaveLength(25);
  });
});

describe("confirming iyzico payments", () => {
  it("counts a sold link, once", async () => {
    await addDonation();
    fetchMock.mockImplementation(async () => linkDetail());

    await sync();
    const first = await donation();
    expect(first.status).toBe("paid");
    expect(first.paid_at).not.toBeNull();
    expect(calls()).toEqual(["GET /v2/iyzilink/products/tok-don-1"]);

    await sync();
    expect(await donation()).toEqual(first);
    expect(calls()).toHaveLength(1);
  });

  it("leaves a link nobody has paid yet alone", async () => {
    await addDonation();
    fetchMock.mockImplementation(async () => linkDetail({ soldCount: 0 }));

    await sync();

    expect((await donation()).status).toBe("pending");
    expect(calls()).toEqual(["GET /v2/iyzilink/products/tok-don-1"]);
  });

  it("never counts a link for a different amount, and tells the operator", async () => {
    await addDonation();
    fetchMock.mockImplementation(async () => linkDetail({ price: "1.00" }));

    await sync();

    expect((await donation()).status).toBe("pending");
    expect(await alerts()).toContain("[reconcile]");
  });

  it("never counts a link in another currency", async () => {
    await addDonation();
    fetchMock.mockImplementation(async () => linkDetail({ currencyCode: "TRY" }));

    await sync();

    expect((await donation()).status).toBe("pending");
  });

  it("keeps iyzico supports out of the bulk expiry, so their links can be closed first", async () => {
    await addDonation("old", 3 * DAY);
    await expireStale(NOW - 2 * DAY);
    expect((await donation("old")).status).toBe("pending");
  });

  it("closes an abandoned link and then gives up on the support", async () => {
    await addDonation("old", 3 * DAY);
    fetchMock.mockImplementation(async (_url, init) =>
      init?.method === "PATCH" ? reply({ status: "success" }) : linkDetail({ conversationId: "old", soldCount: 0 }),
    );

    await sync();

    expect(calls()).toEqual([
      "GET /v2/iyzilink/products/tok-old",
      "PATCH /v2/iyzilink/products/tok-old/status/PASSIVE",
      "GET /v2/iyzilink/products/tok-old",
    ]);
    expect((await donation("old")).status).toBe("expired");
  });

  it("still counts a payment that lands while the link is being closed", async () => {
    await addDonation("old", 3 * DAY);
    let reads = 0;
    fetchMock.mockImplementation(async (_url, init) =>
      init?.method === "PATCH" ? reply({ status: "success" }) : linkDetail({ conversationId: "old", soldCount: reads++ === 0 ? 0 : 1 }),
    );

    await sync();

    expect((await donation("old")).status).toBe("paid");
  });

  it("counts an old payment nobody had checked yet", async () => {
    await addDonation("old", 3 * DAY);
    fetchMock.mockImplementation(async () => linkDetail({ conversationId: "old" }));

    await sync();

    expect((await donation("old")).status).toBe("paid");
    expect(calls()).toEqual(["GET /v2/iyzilink/products/tok-old"]);
  });

  it("gives up on an old support once the creator's keys are gone", async () => {
    await addDonation("old", 3 * DAY);
    await query("UPDATE users SET iyzico_key_enc = NULL");

    await sync();

    expect((await donation("old")).status).toBe("expired");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives up on an old support when iyzico rejects the keys", async () => {
    await addDonation("old", 3 * DAY);
    fetchMock.mockImplementation(async () => reply({}, 401));

    await sync();

    expect((await donation("old")).status).toBe("expired");
    expect(await alerts()).toContain("[reconcile]");
  });

  it("keeps trying an old support while iyzico is down, until it is two weeks old", async () => {
    await addDonation("recent", 3 * DAY);
    await addDonation("ancient", 15 * DAY);
    fetchMock.mockImplementation(async () => reply({}, 503));

    await sync();

    expect((await donation("recent")).status).toBe("pending");
    expect((await donation("ancient")).status).toBe("expired");
  });
});

describe("iyzico keys", () => {
  it("are stored encrypted, and the interface only gets the last four characters", async () => {
    const user = (await getUserById("maker"))!;
    expect(user.iyzicoKeyEnc).not.toContain(API_KEY);
    expect(user.iyzicoKeyEnc).not.toContain(SECRET_KEY);
    expect(readIyzicoCredentials(user.iyzicoKeyEnc)).toEqual(CREDS);
    expect(storedIyzicoKeyLast4(user.iyzicoKeyEnc)).toBe("0001");
    expect(readIyzicoCredentials("not encrypted")).toBeNull();
    expect(readIyzicoCredentials(null)).toBeNull();
    expect(hasPaymentMethod(user)).toBe(true);
  });

  it("are checked with iyzico before they are saved", async () => {
    await query("UPDATE users SET iyzico_key_enc = NULL");
    fetchMock.mockResolvedValue(reply({ status: "success", data: {} }));

    const result = await saveIyzicoKeysAction({}, form({ apiKey: API_KEY, secretKey: SECRET_KEY }));

    expect(result.message).toMatch(/Connected/);
    expect(calls()).toEqual(["GET /v2/iyzilink/products"]);
    expect(readIyzicoCredentials((await getUserById("maker"))!.iyzicoKeyEnc)).toEqual(CREDS);
  });

  it("are refused when iyzico doesn't recognize them", async () => {
    await query("UPDATE users SET iyzico_key_enc = NULL");
    fetchMock.mockResolvedValue(reply({}, 401));

    const result = await saveIyzicoKeysAction({}, form({ apiKey: API_KEY, secretKey: SECRET_KEY }));

    expect(result.error).toMatch(/doesn't recognize these keys/);
    expect((await getUserById("maker"))!.iyzicoKeyEnc).toBeNull();
  });

  it("are refused without asking iyzico when they are sandbox keys or empty", async () => {
    await query("UPDATE users SET iyzico_key_enc = NULL");

    expect((await saveIyzicoKeysAction({}, form({ apiKey: "sandbox-abcdefghijklmnop", secretKey: SECRET_KEY }))).error).toMatch(/sandbox/);
    expect((await saveIyzicoKeysAction({}, form({ apiKey: API_KEY, secretKey: "" }))).error).toMatch(/both/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await getUserById("maker"))!.iyzicoKeyEnc).toBeNull();
  });

  it("never reach the browser: the public page data and the CSV export", async () => {
    const user = (await getUserById("maker"))!;
    const page = JSON.stringify(await loadCreatorPage(user));
    expect(page).toContain('"iyzicoEnabled":true');
    expect(page).not.toContain(user.iyzicoKeyEnc!);
    expect(page).not.toContain(API_KEY);
    expect(page).not.toContain(SECRET_KEY);

    await addDonation();
    await query("UPDATE donations SET status = 'paid', paid_at = ?", [NOW]);
    const csv = await (await exportCsv(new Request("http://x"), { params: Promise.resolve({ username: "maker" }) })).text();
    expect(csv).toContain("iyzico,Ada,tok-don-1");
    expect(csv).not.toContain(user.iyzicoKeyEnc!);
    expect(csv).not.toContain(API_KEY);
    expect(csv).not.toContain(SECRET_KEY);
  });
});
