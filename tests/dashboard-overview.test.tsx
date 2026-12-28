import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The Overview, drawn for the demo creators.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, viewer: "" }));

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
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  return { requireCreator: async () => users.getUserByUsername(mocks.viewer) };
});
vi.mock("../src/lib/reconcile", () => ({ syncCreator: async () => {} }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ refresh() {} }) }));

import DashboardPage from "../src/app/dashboard/page";
import { SCHEMA, query } from "../src/lib/db";
import { seedDemoData } from "../src/lib/demo-seed";

const overview = async (name: string) => {
  mocks.viewer = name;
  return renderToStaticMarkup(await DashboardPage({ searchParams: Promise.resolve({}) }));
};

beforeAll(async () => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await seedDemoData();
});
afterAll(async () => {
  await mocks.db.close();
});

describe("the Overview", () => {
  it("makes the whole row the link for a payment method that isn't set up", async () => {
    const html = await overview("demo-new");
    const row = (method: string) => html.match(new RegExp(`<a[^>]*href="/dashboard/stripe#${method}"[^>]*>(.*?)</a>`))?.[1] ?? "";
    expect(row("paypal")).toContain("PayPal");
    expect(row("paypal")).toContain("Set up");
    expect(row("stripe")).toContain("Stripe");
    // One that is set up is not a link.
    expect(await overview("demo-wallet")).not.toContain('href="/dashboard/stripe#paypal"');
  });

  it("puts Stream alerts under a short list of support, and in a row of its own below a long one", async () => {
    const under = "lg:row-start-3";
    expect(await overview("demo-new")).toContain(under);
    expect(await overview("demo-wallet")).toContain(under);
    const full = await overview("demo-full");
    expect(full).not.toContain(under);
    expect(full).toContain("lg:col-span-12");
    for (const html of [full, await overview("demo-new")]) expect(html.match(/>Stream alerts</g)).toHaveLength(1);

    // Five supports without messages or replies are still a short list.
    await query("UPDATE donations SET message = '', reply = NULL WHERE creator_id = (SELECT id FROM users WHERE username = 'demo-full')");
    expect(await overview("demo-full")).toContain(under);
  });

  it("closes the goal ring only at 100%", async () => {
    const arc = async (units: number) => {
      await query("UPDATE users SET goal_units = ?, goal_period = 'one-time', goal_started_at = 0 WHERE username = 'demo-wallet'", [units]);
      const html = await overview("demo-wallet");
      return { text: html.match(/>(\d+)%</)![1], drawn: Number(html.match(/stroke-dasharray="([\d.]+) 100"/)![1]) };
    };
    // Its two paid supports add up to 7M. The round ends add 3.5% to what is drawn.
    expect(await arc(7)).toEqual({ text: "100", drawn: 100 });
    const near = await arc(8);
    expect(near.text).toBe("87");
    expect(near.drawn + 3.5).toBeCloseTo(87);
  });
});
