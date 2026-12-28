import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, requireCreator: vi.fn(), openUsdcPayment: vi.fn() }));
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
vi.mock("../src/lib/session", () => ({ requireCreator: mocks.requireCreator }));
vi.mock("../src/lib/usdc-payments", () => ({ openUsdcPayment: mocks.openUsdcPayment, attemptUsdcPayment: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }), redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { confirmUsdcPayment } from "../src/app/[username]/actions";
import { SupportForm } from "../src/app/[username]/support-form";
import { saveUsdcAddressAction } from "../src/app/dashboard/actions";
import StripePage from "../src/app/dashboard/stripe/page";
import { SCHEMA, query } from "../src/lib/db";
import { USDC_PAUSED_TEMPLATE, processUsdcPauseEmails, usdcPausedEmail } from "../src/lib/usdc-pause-email";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "../src/lib/usdc-status";
import { hasLivePaymentMethod, hasPaymentMethod } from "../src/lib/users";

const NOW = 1_800_000_000_000;
const WALLET = `0x${"ab".repeat(20)}`;
const form = { username: "maker", displayName: "Maker", avatarUrl: null };
const usdcRadio = (html: string) => html.match(/<input type="radio"[^>]*value="usdc"[^>]*>/)?.[0] ?? "";
const payButtons = (html: string) => (html.match(/<button[^>]*btn-iris[^>]*>/g) ?? []);

async function creator(id: string, columns: Record<string, string> = {}, authId = `github:${id}`) {
  const row = { id, auth_id: authId, login: id, username: id, display_name: id, email: `${id}@example.com`, usdc_address: WALLET, ...columns };
  const keys = Object.keys(row);
  await query(`INSERT INTO users (${keys.join(", ")}, created_at) VALUES (${keys.map(() => "?").join(", ")}, ?)`, [...Object.values(row), NOW]);
}

function provider(ok = true) {
  vi.stubEnv("EMAIL_LIVE_ENABLED", "true");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("EMAIL_FROM", "buymeatokens <hello@example.com>");
  const fetchMock = vi.fn(async () => (ok ? Response.json({ id: "mail" }) : Response.json({ message: "no" }, { status: 422 })));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const recipients = (fetchMock: ReturnType<typeof provider>) =>
  fetchMock.mock.calls.map((call) => [JSON.parse(String((call as unknown as [string, RequestInit])[1].body)).to].flat()[0]).sort();

beforeAll(async () => { mocks.db = new PGlite(); await mocks.db.exec(SCHEMA); });
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users CASCADE");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => { queueMicrotask(fn); return 0; }) as never);
  mocks.openUsdcPayment.mockReset();
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
afterAll(async () => { await mocks.db.close(); });

describe("while USDC is paused", () => {
  it("is paused", () => expect(USDC_PAUSED).toBe(true));

  it("shows USDC as a disabled choice with the reason and picks another method", () => {
    const html = renderToStaticMarkup(<SupportForm {...form} cardEnabled={false} paypalEnabled usdcAddress={WALLET} disabledReason={null} />);
    expect(usdcRadio(html)).toContain('disabled=""');
    expect(usdcRadio(html)).not.toContain("checked");
    expect(html.match(/<input type="radio"[^>]*value="paypal"[^>]*>/)?.[0]).toContain('checked=""');
    expect(html.split(USDC_PAUSED_REASON)).toHaveLength(2);
    expect(html).not.toContain(WALLET);
    expect(payButtons(html).every((b) => !/ disabled=""/.test(b))).toBe(true);
  });

  it("can't be paid when USDC is the only method, and says why once", () => {
    const html = renderToStaticMarkup(<SupportForm {...form} cardEnabled={false} paypalEnabled={false} usdcAddress={WALLET} disabledReason={USDC_PAUSED_REASON} />);
    expect(usdcRadio(html)).toContain('disabled=""');
    expect(html.split(USDC_PAUSED_REASON)).toHaveLength(2);
    expect(payButtons(html).every((b) => / disabled=""/.test(b))).toBe(true);
    expect(html).not.toContain(WALLET);
  });

  it("says nothing about USDC on pages that never connected it", () => {
    const html = renderToStaticMarkup(<SupportForm {...form} cardEnabled paypalEnabled usdcAddress={null} disabledReason={null} />);
    expect(usdcRadio(html)).toBe("");
    expect(html).not.toContain(USDC_PAUSED_REASON);
  });

  it("refuses payments and new wallets on the server too", async () => {
    await creator("maker", { usdc_address: "" });
    expect(await confirmUsdcPayment({ username: "maker", txHash: `0x${"1".repeat(64)}`, name: "", message: "" })).toEqual({ ok: false, message: USDC_PAUSED_REASON });
    expect(mocks.openUsdcPayment).not.toHaveBeenCalled();

    const { TERMS_VERSION } = await import("../src/lib/legal/config");
    mocks.requireCreator.mockResolvedValue({ id: "maker", username: "maker", termsVersion: TERMS_VERSION, termsAcceptedAt: NOW, ageConfirmedAt: NOW });
    const data = new FormData();
    data.set("address", WALLET);
    expect(await saveUsdcAddressAction({}, data)).toEqual({ error: USDC_PAUSED_REASON });
    expect((await query("SELECT usdc_address FROM users WHERE id = 'maker'")).rows[0].usdc_address).toBe("");
  });

  it("doesn't count a wallet as a way to get paid", () => {
    const only = { stripeKeyEnc: null, stripeMode: null, usdcAddress: WALLET, paypalEmail: null };
    expect([hasPaymentMethod(only), hasLivePaymentMethod(only)]).toEqual([false, false]);
    expect(hasLivePaymentMethod({ ...only, paypalEmail: "pay@example.com" })).toBe(true);
  });

  it("explains it on the Payments page, without the address form but with a way to remove the saved address", async () => {
    mocks.requireCreator.mockResolvedValue({ username: "maker", stripeKeyEnc: null, stripeMode: null, paypalEmail: null, usdcAddress: WALLET });
    const html = renderToStaticMarkup(await StripePage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain(USDC_PAUSED_REASON);
    expect(html).toContain("Remove saved address");
    expect(html).not.toContain('name="address"');
    expect(html).not.toContain("Accepting USDC");
  });
});

describe("the pause notice", () => {
  it("goes once to every GitHub creator with a wallet and to nobody else", async () => {
    await creator("wallet");
    await creator("both", { paypal_email: "pay@example.com" });
    await creator("none", { usdc_address: "" });
    await creator("nomail", { email: "" });
    await creator("demo", {}, "dev:demo");
    const fetchMock = provider();
    expect(await processUsdcPauseEmails()).toEqual({ sent: 2 });
    expect(recipients(fetchMock)).toEqual(["both@example.com", "wallet@example.com"]);
    expect(await processUsdcPauseEmails()).toEqual({});
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends one copy when two workers overlap, and works through more than one tick", async () => {
    for (let i = 0; i < 7; i++) await creator(`c${i}`);
    const fetchMock = provider();
    await Promise.all([processUsdcPauseEmails(), processUsdcPauseEmails()]);
    await processUsdcPauseEmails();
    expect(recipients(fetchMock)).toEqual(Array.from({ length: 7 }, (_, i) => `c${i}@example.com`));
  });

  it("retries a rejection after five minutes, three attempts at most", async () => {
    await creator("wallet");
    const fetchMock = provider(false);
    expect(await processUsdcPauseEmails()).toEqual({ failed: 1 });
    expect(await processUsdcPauseEmails()).toEqual({});
    for (const minutes of [6, 12, 18, 24]) {
      vi.mocked(Date.now).mockReturnValue(NOW + minutes * 60_000);
      await processUsdcPauseEmails();
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("sends nothing unless live email is on", async () => {
    await creator("wallet");
    const fetchMock = provider();
    vi.stubEnv("EMAIL_LIVE_ENABLED", "false");
    expect(await processUsdcPauseEmails()).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await query("SELECT 1 FROM creator_email_deliveries WHERE template = ?", [USDC_PAUSED_TEMPLATE])).rows).toHaveLength(0);
  });

  it("greets a name like The Octocat in full, escaped and on one line", () => {
    const mail = (name: string) => usdcPausedEmail({ name, username: "ada", otherMethods: [] });
    expect(mail("Ada Lovelace").text).toMatch(/^Hi Ada,\n/);
    expect(mail("The\r\nOctocat").text).toMatch(/^Hi The Octocat,\n/);
    expect(mail(" ").text).toMatch(/^Hi ada,\n/);
    expect(mail("The <b>Foo</b>").html).toContain("Hi The &lt;b&gt;Foo&lt;/b&gt;,");
    expect(mail("The Octocat").subject).toBe(mail("Ada").subject);
  });

  it("tells creators what it means for them", () => {
    const only = usdcPausedEmail({ name: "<b>Ada</b> L", username: "ada", otherMethods: [] });
    const both = usdcPausedEmail({ name: "Ada", username: "ada", otherMethods: ["PayPal", "Stripe"] });
    expect(only.text).toContain("USDC was the only way to pay you");
    expect(only.html).not.toContain("<b>Ada</b>");
    expect(both.text).toContain("still pay you with PayPal and Stripe");
    // Only a creator with no other method has something to do, so only that one has a button.
    expect(only.html).toContain("/dashboard/stripe");
    expect(only.text).toContain("/dashboard/stripe");
    expect(both.html).not.toContain("/dashboard/stripe");
    for (const mail of [only, both]) {
      expect(mail.fromName).toBe("Renan from buymeatokens");
      expect(mail.text).toContain("the legal side isn't clear");
      expect(mail.text).toContain("I don't have a date");
      expect(mail.text).toContain("isn't affected");
    }
  });
});
