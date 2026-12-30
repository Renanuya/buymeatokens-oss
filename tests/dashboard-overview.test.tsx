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
import SupportPage from "../src/app/dashboard/support/page";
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
  it("links every payment method to its settings, and says where each one stands", async () => {
    const html = await overview("demo-new");
    const tile = (page: string, method: string) => page.match(new RegExp(`<a[^>]*href="/dashboard/stripe#${method}"[^>]*>(.*?)</a>`))?.[1] ?? "";
    expect(tile(html, "paypal")).toContain("Set up");
    expect(tile(html, "stripe")).toContain("Set up");
    const paypal = tile(await overview("demo-wallet"), "paypal");
    expect(paypal).toContain("On");
    expect(paypal).not.toContain("Set up");
  });

  it("shows the latest four supports, each a link to where it is answered", async () => {
    const links = (html: string) => html.match(/href="\/dashboard\/support#/g) ?? [];
    const full = await overview("demo-full");
    expect(links(full)).toHaveLength(4);
    expect(full).toContain('href="/dashboard/support"');
    expect(full).not.toContain("Your next supporter");
    const few = await overview("demo-wallet");
    expect(links(few)).toHaveLength(2);
    expect(few).toContain("Your next supporter");
  });

  it("lists every support on its own page, with a place for each link", async () => {
    mocks.viewer = "demo-full";
    const html = renderToStaticMarkup(await SupportPage({ searchParams: Promise.resolve({}) }));
    expect(html.match(/<li id="/g)).toHaveLength(5);
    expect(html).toContain("Thank you, Hana!");
    expect(html).not.toContain("Show more");
    for (const [, id] of (await overview("demo-full")).matchAll(/href="\/dashboard\/support#([^"]+)"/g)) expect(html).toContain(`<li id="${id}"`);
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
