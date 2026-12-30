import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

process.env.ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");

const mocks = vi.hoisted(() => ({ db: null as unknown as TestDb }));

vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));

import { SCHEMA, query } from "../src/lib/db";
import { openTestDb, type TestDb } from "./support/test-db";
import { encrypt } from "../src/lib/crypto";
import { claimRefundCheck, getStats, setStripeRefunded } from "../src/lib/donations";
import { paymentHistory } from "../src/lib/payment-history";
import { syncRefunds } from "../src/lib/reconcile";
import { getUserById, setStripeKey } from "../src/lib/users";

const DAY = 86_400_000;
const budget = () => AbortSignal.timeout(5_000);
const fetchMock = vi.fn<typeof fetch>();

type Refund = { amount: number; status?: string; currency?: string };
/** What Stripe holds: the refunds of each payment, and whether the key may read them. */
let refunds: Record<string, Refund[]>;
let allowed: boolean;

async function stripe(input: RequestInfo | URL): Promise<Response> {
  const url = new URL(String(input));
  if (url.pathname.startsWith("/v1/checkout/sessions/")) {
    const id = url.pathname.split("/").pop()!.replace(/^cs_/, "");
    return Response.json({ id: `cs_${id}`, status: "complete", payment_status: "paid", payment_intent: `pi_${id}`, metadata: { donation_id: id } });
  }
  if (!allowed) return Response.json({ error: { message: "The provided key does not have the required permissions" } }, { status: 403 });
  const list = refunds[url.searchParams.get("payment_intent") ?? ""] ?? [];
  return Response.json({ data: list.map((r) => ({ status: "succeeded", currency: "usd", ...r })) });
}

async function creator(id: string) {
  await query(
    `INSERT INTO users (id, auth_id, login, username, display_name, stripe_key_enc, stripe_mode, unit_price_cents, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'live', 100, ?)`,
    [id, `github:${id}`, id, id, id, encrypt("rk_live_123"), Date.now()],
  );
}

async function paid(id: string, { owner = "maker", daysAgo = 1, cents = 1000 } = {}) {
  const at = Date.now() - daysAgo * DAY;
  await query(
    `INSERT INTO donations (id, creator_id, stripe_mode, stripe_session_id, units, amount_cents, supporter_name, message, status, method, created_at, paid_at)
     VALUES (?, ?, 'live', ?, ?, ?, 'Ada', '', 'paid', 'stripe', ?, ?)`,
    [id, owner, `cs_${id}`, cents / 100, cents, at, at],
  );
}

const maker = async () => (await getUserById("maker"))!;
const total = () => getStats("maker", "live");
const later = () => query("UPDATE donations SET stripe_refund_checked_at = stripe_refund_checked_at - ?", [DAY]);
const events = async () => (await query("SELECT event_type FROM webhook_deliveries")).rows.map((r) => r.event_type);
const alerts = async () => (await query("SELECT tag FROM ops_events")).rows.map((r) => r.tag);

beforeAll(async () => {
  mocks.db = await openTestDb();
  await mocks.db.exec(SCHEMA);
});
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users CASCADE; TRUNCATE ops_events");
  refunds = {};
  allowed = true;
  fetchMock.mockReset();
  fetchMock.mockImplementation(stripe);
  vi.stubGlobal("fetch", fetchMock);
  await creator("maker");
  await query(
    `INSERT INTO webhook_endpoints (id, creator_id, slot, url, secret_enc, created_at) VALUES ('ep1', 'maker', 1, 'https://example.com/hook', ?, ?)`,
    [encrypt("whsec_test"), Date.now()],
  );
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => mocks.db.close());

it("leaves what remains after a partial refund: $2 of $10 leaves $8", async () => {
  await paid("d1");
  refunds.pi_d1 = [{ amount: 200 }];

  await syncRefunds(null, budget());

  expect(await total()).toEqual({ units: 8, cents: 800, supporters: 1 });
  expect((await paymentHistory("maker")).confirmed).toMatchObject([{ state: "partially_refunded", sentCents: 1000, refundedCents: 200 }]);
  expect(await events()).toEqual([]);
});

it("counts each refund once, however often it asks, and adds later ones", async () => {
  await paid("d1");
  refunds.pi_d1 = [{ amount: 200 }];
  await syncRefunds(null, budget());
  await later();
  await syncRefunds(null, budget());
  expect(await total()).toMatchObject({ units: 8, cents: 800 });

  refunds.pi_d1.push({ amount: 300 });
  await later();
  await syncRefunds(null, budget());
  expect(await total()).toMatchObject({ units: 5, cents: 500 });
});

it("stops counting a fully refunded payment and tells integrations once", async () => {
  await paid("d1");
  refunds.pi_d1 = [{ amount: 200 }];
  await syncRefunds(null, budget());
  refunds.pi_d1.push({ amount: 800 });
  await later();
  await syncRefunds(null, budget());
  await later();
  await syncRefunds(null, budget());

  expect(await total()).toEqual({ units: 0, cents: 0, supporters: 0 });
  expect((await paymentHistory("maker")).confirmed).toMatchObject([{ state: "reversed", sentCents: 1000, refundedCents: 1000 }]);
  expect(await events()).toEqual(["support.reversed"]);
});

it("puts a refund back that failed, and counts one still on its way", async () => {
  await paid("d1");
  refunds.pi_d1 = [{ amount: 1000, status: "pending" }];
  await syncRefunds(null, budget());
  expect(await total()).toMatchObject({ cents: 0 });

  refunds.pi_d1 = [{ amount: 1000, status: "failed" }];
  await later();
  await syncRefunds(null, budget());
  expect(await total()).toEqual({ units: 10, cents: 1000, supporters: 1 });
  expect((await paymentHistory("maker")).confirmed).toMatchObject([{ state: "settled", refundedCents: 0 }]);
});

it("applies a refund once when two passes run together, and drops an answer a newer check overtook", async () => {
  await paid("d1");
  refunds.pi_d1 = [{ amount: 1000 }];
  const user = await maker();
  await Promise.all([syncRefunds(user, budget()), syncRefunds(user, budget()), syncRefunds(null, budget())]);
  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/refunds"))).toHaveLength(1);
  expect(await events()).toEqual(["support.reversed"]);

  await paid("d2");
  expect(await claimRefundCheck("d2", null, 1)).toBe(true);
  expect(await claimRefundCheck("d2", null, 2)).toBe(false);
  expect(await claimRefundCheck("d2", 1, 2)).toBe(true);
  await setStripeRefunded("d2", 500, 1);
  expect(await total()).toMatchObject({ cents: 1000 });
});

it("asks for the refunds only, and at most once a day per payment", async () => {
  await paid("d1");
  await syncRefunds(null, budget());
  await syncRefunds(null, budget());
  expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual(["/v1/checkout/sessions/cs_d1", "/v1/refunds"]);

  // The payment's reference is kept, so the next day takes one request.
  await later();
  await syncRefunds(null, budget());
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("keeps counting when the key can't read refunds, without alerts or holding back other creators", async () => {
  await creator("other");
  for (const id of ["d1", "d2", "d3"]) await paid(id, { daysAgo: 5 });
  allowed = false;
  await syncRefunds(null, budget());

  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/refunds"))).toHaveLength(1);
  expect(await total()).toMatchObject({ cents: 3000 });
  expect((await maker()).stripeRefundsDeniedAt).not.toBeNull();
  expect(await alerts()).toEqual([]);

  // Even with room for one, the other creator's payment gets its turn.
  allowed = true;
  await paid("o1", { owner: "other" });
  refunds.pi_o1 = [{ amount: 1000 }];
  await syncRefunds(null, budget(), 1);
  expect(await getStats("other", "live")).toMatchObject({ cents: 0 });

  // The creator edited the key: the next day's pass asks again, and none of the payments lost its place.
  await query("UPDATE users SET stripe_refunds_denied_at = stripe_refunds_denied_at - ?", [DAY]);
  refunds.pi_d2 = [{ amount: 1000 }];
  await syncRefunds(null, budget());
  expect(await total()).toMatchObject({ cents: 2000 });
  expect((await maker()).stripeRefundsDeniedAt).toBeNull();
});

it("a new key starts without the old one's refusal", async () => {
  await setStripeKey("maker", encrypt("rk_live_a"), "live", 5);
  expect((await maker()).stripeRefundsDeniedAt).toBe(5);
  await setStripeKey("maker", encrypt("rk_live_b"), "live");
  expect((await maker()).stripeRefundsDeniedAt).toBeNull();
});

it("changes nothing when Stripe fails or answers in another currency, and goes on with the rest", async () => {
  for (const id of ["d1", "d2", "d3"]) await paid(id);
  refunds.pi_d1 = refunds.pi_d3 = [{ amount: 1000 }];
  refunds.pi_d2 = [{ amount: 1000, currency: "inr" }];
  await query("UPDATE donations SET stripe_payment_intent = 'pi_' || id");
  fetchMock.mockImplementationOnce(async () => Response.json({ error: { message: "boom" } }, { status: 500 }));

  await syncRefunds(null, budget());

  expect(await total()).toMatchObject({ cents: 2000 });
  expect(await alerts()).toContain("[stripe refunds]");
});

it("keeps a payment's place when time runs out", async () => {
  await paid("d1");
  fetchMock.mockImplementation((_url, init) => new Promise((_ok, no) => init?.signal?.addEventListener("abort", () => no(init.signal!.reason), { once: true })));
  await syncRefunds(null, AbortSignal.timeout(50));
  expect(await alerts()).toEqual([]);

  fetchMock.mockImplementation(stripe);
  refunds.pi_d1 = [{ amount: 1000 }];
  await syncRefunds(null, budget());
  expect(await total()).toMatchObject({ cents: 0 });
});

it("doesn't ask about payments older than 180 days, in the other mode, or without a key", async () => {
  await paid("old", { daysAgo: 181 });
  await paid("d1");
  await query("UPDATE donations SET stripe_mode = 'test' WHERE id = 'd1'");
  await syncRefunds(null, budget());
  await setStripeKey("maker", null, null);
  await query("UPDATE donations SET stripe_mode = 'live'");
  await syncRefunds(null, budget());
  expect(fetchMock).not.toHaveBeenCalled();
});
