import postgres from "postgres";
import { afterAll, beforeAll, expect, it } from "vitest";
import { openChrome, type Chrome } from "../scripts/lib/chrome";
import { openTestDb, type TestDb } from "../tests/support/test-db";
import { startSite } from "./site";
import { KEY, startProviders } from "./stripe";
import { Visitor } from "./visitor";

// The way money takes through the built site, in a real browser on a real Postgres: a creator signs up and connects a
// payment method, a supporter pays, and the support counts. Stripe and PayPal are stand-ins (e2e/stripe.ts).

let providers: Awaited<ReturnType<typeof startProviders>>;
let db: TestDb;
let sql: postgres.Sql;
let site: Awaited<ReturnType<typeof startSite>>;
let chrome: Chrome;

beforeAll(async () => {
  if (!process.env.TEST_POSTGRES_URL) throw new Error("Set TEST_POSTGRES_URL, see docs/development.md");
  providers = await startProviders();
  db = await openTestDb();
  sql = postgres(process.env.POSTGRES_URL!, { max: 1, onnotice: () => {} });
  site = await startSite(process.env.POSTGRES_URL!, providers.origin);
  // The browser reaches this machine only, too, also where a proxy would look names up for it.
  chrome = await openChrome(["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"]);
});

afterAll(async () => {
  await chrome?.close();
  await site?.close();
  await sql?.end();
  await db?.close();
  await providers?.close();
});

/** Logs in, claims the page `name` and stops at the payments step of the setup. */
async function signUp(name: string): Promise<Visitor> {
  const creator = await Visitor.arrive(chrome);
  await creator.open(`${site.url}/login`);
  await creator.type("Development login", name);
  await creator.click("Continue without GitHub");
  await creator.arrives("/onboarding/name");
  await creator.type("Your link", name);
  await creator.type("Display name", "Ada");
  for (const document of ["Terms of Service", "Privacy Policy"]) {
    await creator.click(document);
    await creator.click("I have read and agree"); // scrolls to the end
    await creator.sees("You can now accept.");
    await creator.click("I have read and agree");
  }
  await creator.tick("input[type=checkbox]");
  await creator.click("Claim my page");
  await creator.arrives("/onboarding/project");
  await creator.click("Skip");
  await creator.arrives("/onboarding/payments");
  return creator;
}

/** Fills in the support form on the creator's page: 5M tokens, with a name and a message. */
async function writeSupport(name: string, message: string): Promise<Visitor> {
  const supporter = await Visitor.arrive(chrome);
  await supporter.open(`${site.url}/${name}`);
  await supporter.click("5M");
  await supporter.type("Your name", "Grace");
  await supporter.type("Message", message);
  return supporter;
}

const supports = (name: string) =>
  sql`SELECT d.status, d.method, d.units, d.amount_cents::int AS cents, d.supporter_name AS supporter
      FROM donations d JOIN users u ON u.id = d.creator_id WHERE u.username = ${name}`.then((rows) => rows.map((row) => ({ ...row })));

async function connectStripe(creator: Visitor) {
  await creator.click("Stripe");
  await creator.type("Restricted key", KEY);
  await creator.click("Save");
  await creator.sees("Test mode, no real money");
  // A test key takes no real money, so the setup still counts payments as skipped.
  await creator.click("Skip for now");
  await creator.arrives("/onboarding/done");
}

it.concurrent("card: sign up, connect Stripe, get paid, and the supporter sees it", async () => {
  const creator = await signUp("card-creator");
  // A key Stripe doesn't know isn't saved.
  await creator.click("Stripe");
  await creator.type("Restricted key", `${KEY}typo`);
  await creator.click("Save");
  await creator.sees("Stripe doesn't recognize this key.");
  await creator.click("Stripe");
  await connectStripe(creator);

  const supporter = await writeSupport("card-creator", "Ship it");
  await supporter.click("Support with $5");
  await supporter.sees("Checkout $5.00");
  expect(await supports("card-creator")).toEqual([{ status: "pending", method: "stripe", units: 5, cents: 500, supporter: "Grace" }]);

  await supporter.click("Pay");
  await supporter.arrives("/card-creator/thanks");
  await supporter.sees("You just bought Ada 5M AI tokens ($5).");
  expect(await supports("card-creator")).toEqual([{ status: "paid", method: "stripe", units: 5, cents: 500, supporter: "Grace" }]);

  await supporter.click("Back to Ada");
  await supporter.arrives("/card-creator");
  await supporter.sees("Ship it");
  await creator.open(`${site.url}/dashboard`);
  await creator.sees("Ship it");
});

it.concurrent("card: a supporter who never comes back is counted once by the daily job", async () => {
  await connectStripe(await signUp("cron-creator"));
  const supporter = await writeSupport("cron-creator", "Closed the tab");
  await supporter.click("Support with $5");
  await supporter.sees("Checkout $5.00");
  const checkout = await supporter.url();

  // Not paid yet, so nothing counts.
  await site.reconcile();
  expect(await supports("cron-creator")).toMatchObject([{ status: "pending" }]);

  // Paid, but the way back to the site is never followed.
  expect((await fetch(checkout.href.replace("/pay/", "/paid/"), { method: "POST", redirect: "manual" })).status).toBe(303);
  await Promise.all([site.reconcile(), site.reconcile()]);
  await site.reconcile();
  expect(await supports("cron-creator")).toEqual([{ status: "paid", method: "stripe", units: 5, cents: 500, supporter: "Grace" }]);

  await supporter.open(`${site.url}/cron-creator`);
  await supporter.sees("Closed the tab");
});

it.concurrent("PayPal: the link pays the creator, and only a message PayPal confirms counts, once", async () => {
  const creator = await signUp("wallet-creator");
  await creator.click("PayPal");
  await creator.type("Your PayPal email", "ada@example.com");
  await creator.click("Save");
  await creator.sees("ada@example.com");
  await creator.click("Finish");
  await creator.arrives("/onboarding/done");

  const supporter = await writeSupport("wallet-creator", "From PayPal");
  await supporter.click("Pay $5 with PayPal");
  const link = await supporter.wait("PayPal", async () => {
    const url = await supporter.url();
    return url.host === "www.sandbox.paypal.com" ? url.searchParams : null;
  });
  expect(Object.fromEntries(link)).toMatchObject({ cmd: "_xclick", business: "ada@example.com", amount: "5.00", currency_code: "USD", notify_url: `${site.url}/api/paypal/ipn` });

  const notify = (txn: string, fromPaypal: boolean) => {
    const message = new URLSearchParams({
      payment_status: "Completed",
      txn_type: "web_accept",
      txn_id: txn,
      business: link.get("business")!,
      receiver_email: link.get("business")!,
      mc_gross: link.get("amount")!,
      mc_currency: link.get("currency_code")!,
      custom: link.get("custom")!,
    }).toString();
    if (fromPaypal) providers.paypalMessages.add(message);
    return fetch(link.get("notify_url")!, { method: "POST", body: message, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  };
  await notify("FORGED", false);
  expect(await supports("wallet-creator")).toMatchObject([{ status: "pending" }]);

  // PayPal can send the same message more than once, also at the same time.
  const answers = await Promise.all([notify("TXN1", true), notify("TXN1", true)]);
  answers.push(await notify("TXN1", true));
  expect(answers.map((res) => res.status)).toEqual([200, 200, 200]);
  expect(await supports("wallet-creator")).toEqual([{ status: "paid", method: "paypal", units: 5, cents: 500, supporter: "Grace" }]);

  await supporter.open(link.get("return")!);
  await supporter.sees("From PayPal");
});
