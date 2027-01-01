import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, headers: new Headers() }));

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
vi.mock("next/headers", () => ({ headers: async () => mocks.headers, cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { url });
  },
}));

import { startCheckout, startPaypal } from "../src/app/[username]/actions";
import { GET as cron } from "../src/app/api/cron/reconcile/route";
import { CHECKOUTS_PER_HOUR, takeCheckout } from "../src/lib/checkout-limit";
import { encrypt } from "../src/lib/crypto";
import { SCHEMA, query } from "../src/lib/db";
import { markPaid, markPaypalPaid, pruneUnpaidDonations, recordRepeatPaypal } from "../src/lib/donations";
import { syncAll, syncCreator } from "../src/lib/reconcile";
import { getUserById } from "../src/lib/users";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Math.floor(Date.now() / HOUR) * HOUR + HOUR / 2;
const budget = () => AbortSignal.timeout(30_000);
const from = (ip: string) => new Headers(ip ? { "x-real-ip": ip } : {});

const stripe = vi.fn<typeof fetch>();
/** The session ids Stripe reports as paid; every other one is still open. */
const paidSessions = new Set<string>();

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
afterAll(async () => {
  await mocks.db.close();
});

beforeEach(async () => {
  vi.stubEnv("APP_URL", "https://buymeatokens.test");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-that-is-long-enough");
  vi.stubEnv("ENCRYPTION_KEY", Buffer.alloc(32, 9).toString("base64"));
  vi.stubEnv("CRON_SECRET", "cron-secret");
  await mocks.db.exec("TRUNCATE users CASCADE; TRUNCATE checkout_limits; TRUNCATE ops_events");
  await query(
    `INSERT INTO users (id, auth_id, username, stripe_key_enc, stripe_mode, paypal_email, created_at)
     VALUES ('maker', 'github:1', 'maker', ?, 'test', 'maker@example.com', ?)`,
    [encrypt("rk_test_123"), NOW],
  );
  mocks.headers = from("203.0.113.9");
  paidSessions.clear();
  stripe.mockReset();
  stripe.mockImplementation(async (input, init) => {
    if (init?.method === "POST") return Response.json({ id: `cs_${stripe.mock.calls.length}`, url: "https://checkout.stripe.test/pay" });
    const id = decodeURIComponent(String(input).split("/").pop() ?? "");
    const paid = paidSessions.has(id);
    return Response.json({
      id,
      url: null,
      status: paid ? "complete" : "open",
      payment_status: paid ? "paid" : "unpaid",
      metadata: { donation_id: id.replace(/^cs_/, "") },
    });
  });
  vi.stubGlobal("fetch", stripe);
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Submits the support form and returns where it leads. */
async function press(action: typeof startPaypal): Promise<string> {
  const form = new FormData();
  form.set("username", "maker");
  form.set("units", "5");
  return action(form).then(
    () => "",
    (error: { url?: string }) => {
      if (!error.url) throw error;
      return error.url;
    },
  );
}
const count = async (sql: string) => Number((await query(`SELECT COUNT(*) AS n FROM ${sql}`)).rows[0].n);

async function row(id: string, ageMs: number, columns: Record<string, string | number | null> = {}) {
  const all = { id, creator_id: "maker", stripe_mode: "test", units: 1, amount_cents: 100, status: "pending", created_at: NOW - ageMs, ...columns };
  const names = Object.keys(all);
  await query(`INSERT INTO donations (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`, Object.values(all));
}
const ids = async () => (await query("SELECT id FROM donations ORDER BY id")).rows.map((r) => String(r.id));

describe("starting a checkout", () => {
  it("stops after 30 an hour from one address, over both methods, before a row or a Stripe call", async () => {
    for (let i = 0; i < CHECKOUTS_PER_HOUR; i++) {
      expect(await press(i % 2 ? startPaypal : startCheckout)).toMatch(/^https:\/\/(www\.paypal\.com|checkout\.stripe\.test)\//);
    }
    const calls = stripe.mock.calls.length;

    expect(await press(startCheckout)).toBe("/maker?error=busy");
    expect(await press(startPaypal)).toBe("/maker?error=busy");
    expect(await count("donations")).toBe(30);
    expect(stripe).toHaveBeenCalledTimes(calls);

    // Someone else can still support the same creator, and so can this address in the next hour.
    mocks.headers = from("203.0.113.10");
    expect(await press(startPaypal)).toContain("paypal.com");
    mocks.headers = from("203.0.113.9");
    vi.spyOn(Date, "now").mockReturnValue(NOW + HOUR);
    expect(await press(startPaypal)).toContain("paypal.com");
  });

  it("lets exactly 30 through when they arrive at once", async () => {
    const urls = await Promise.all(Array.from({ length: 45 }, () => press(startPaypal)));
    expect(urls.filter((url) => url === "/maker?error=busy")).toHaveLength(15);
    expect(await count("donations")).toBe(30);
    // Each one keeps the address it was sent to.
    expect(await count("donations d JOIN users u ON u.id = d.creator_id AND u.paypal_email = d.paypal_receiver")).toBe(30);
  });

  it("has no limit when there is no address", async () => {
    mocks.headers = from("");
    for (let i = 0; i < 35; i++) expect(await press(startPaypal)).toContain("paypal.com");
    expect(await count("checkout_limits")).toBe(0);
  });

  it("doesn't count a press that can't start a checkout", async () => {
    await query("UPDATE users SET paypal_email = NULL");
    expect(await press(startPaypal)).toBe("/maker?error=setup");
    expect(await count("checkout_limits")).toBe(0);
  });

  it("stores no address, and a different key every hour", async () => {
    await takeCheckout(from("203.0.113.9"), NOW);
    await takeCheckout(from("203.0.113.9"), NOW + HOUR);
    const { rows } = await query("SELECT * FROM checkout_limits");
    expect(rows).toHaveLength(2);
    expect(rows[0].key).not.toBe(rows[1].key);
    expect(JSON.stringify(rows)).not.toContain("203.0.113");
  });
});

describe("asking Stripe about pending checkouts", () => {
  /** `open` older checkouts nobody paid, and a paid one behind them. */
  async function queue(open: number) {
    for (let i = 0; i < open; i++) await row(`open${i}`, 10 * HOUR - i, { stripe_session_id: `cs_open${i}` });
    await row("real", HOUR, { stripe_session_id: "cs_real" });
    paidSessions.add("cs_real");
  }
  const real = async () => (await query("SELECT status FROM donations WHERE id = 'real'")).rows[0].status;

  it("reaches a paid one behind a full batch of unpaid ones on the next daily pass", async () => {
    await queue(200);
    expect(await syncAll(budget())).toEqual({ checked: 200, paid: 0 });
    expect(await syncAll(budget())).toEqual({ checked: 200, paid: 1 });
    expect(await real()).toBe("paid");
  });

  it("does the same for a creator's own dashboard visits", async () => {
    await queue(20);
    const creator = (await getUserById("maker"))!;
    await syncCreator(creator, budget());
    expect(await real()).toBe("pending");
    await syncCreator(creator, budget());
    expect(await real()).toBe("paid");
  });

  it("goes on past ones that keep failing", async () => {
    await queue(20);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const answer = stripe.getMockImplementation()!;
    stripe.mockImplementation(async (input, init) =>
      String(input).includes("cs_open") ? Response.json({ error: { message: "boom" } }, { status: 500 }) : answer(input, init),
    );
    const creator = (await getUserById("maker"))!;
    await syncCreator(creator, budget());
    await syncCreator(creator, budget());
    expect(await real()).toBe("paid");
  });

  it("asks about a pending one again on every pass, and counts it once when passes overlap", async () => {
    await queue(0);
    paidSessions.clear();
    await syncAll(budget());
    paidSessions.add("cs_real");
    const [a, b] = await Promise.all([syncAll(budget()), syncAll(budget())]);
    expect(a.checked + b.checked).toBeGreaterThan(0);
    expect(await real()).toBe("paid");
    expect(await markPaid("real")).toBe(false);
  });
});

describe("deleting checkouts nobody paid", () => {
  const old = 36 * DAY;

  it("deletes the unpaid ones after 35 days and keeps everything that was ever paid", async () => {
    await row("pending", old);
    await row("expired", old, { status: "expired", stripe_session_id: "cs_expired" });
    await row("failed", old, { status: "failed" });
    await row("young", 34 * DAY, { status: "expired" });
    await row("paid-card", old, { status: "paid", paid_at: NOW - old });
    await row("paid-paypal", old, { status: "paid", method: "paypal", tx_hash: "TX1", paid_at: NOW - old });
    await row("refunded", old, { status: "failed", method: "paypal", tx_hash: "TX2", paid_at: NOW - old });

    const deleted = await Promise.all([pruneUnpaidDonations(NOW), pruneUnpaidDonations(NOW)]);
    expect(deleted.reduce((a, b) => a + b)).toBe(3);
    expect(await ids()).toEqual(["paid-card", "paid-paypal", "refunded", "young"]);
    expect(await pruneUnpaidDonations(NOW)).toBe(0);
  });

  it("keeps a refunded payment from counting again when its notification is repeated later", async () => {
    await row("refunded", old, { status: "failed", method: "paypal", tx_hash: "TX2", paid_at: NOW - old });
    await pruneUnpaidDonations(NOW);
    expect(await markPaypalPaid("refunded", "TX2", 100, 1)).toBe(false);
    expect(await recordRepeatPaypal("refunded", "TX2", 100, 1)).toBe(false);
    expect(await count("donations WHERE status = 'paid'")).toBe(0);
  });

  it("runs with the daily job, which also drops the counts of past hours", async () => {
    await row("pending", old);
    await takeCheckout(from("203.0.113.9"), NOW - HOUR);
    await takeCheckout(from("203.0.113.9"), NOW);
    const res = await cron(new Request("https://buymeatokens.test/api/cron/reconcile", { headers: { authorization: "Bearer cron-secret" } }));
    expect(res.status).toBe(200);
    expect(await ids()).toEqual([]);
    expect(await count("checkout_limits")).toBe(1);
    expect(await count("ops_events")).toBe(0);
  });
});
