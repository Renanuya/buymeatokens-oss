import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, startPaypal: vi.fn() }));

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
vi.mock("../src/app/[username]/actions", () => ({ startCheckout: vi.fn(), startPaypal: vi.fn() }));

import { SupportForm } from "../src/app/[username]/support-form";
import { SupportItem } from "../src/components/creator-profile";
import { SCHEMA, query } from "../src/lib/db";
import { discordPayload } from "../src/lib/discord";
import { listRecentPaid, markPaid, supporterSummary } from "../src/lib/donations";
import { getLegalDocument } from "../src/lib/legal/documents";
import { listExportRows } from "../src/lib/payment-export";
import { alertsAfter } from "../src/lib/stream-alerts";
import { supportEmail } from "../src/lib/support-emails";

// Supporters are told that an empty name shows as "Someone". Every place a paid payment reaches has to keep that.

describe("support left without a name", () => {
  beforeAll(async () => {
    mocks.db = new PGlite();
    await mocks.db.exec(SCHEMA);
    await query(
      "INSERT INTO users (id, auth_id, login, username, display_name, created_at) VALUES ('maker', 'github:maker', 'maker', 'maker', 'Maker', 1)",
    );
    await query(
      "INSERT INTO webhook_endpoints (id, creator_id, slot, url, secret_enc, created_at) VALUES ('ep', 'maker', 1, 'https://hooks.example.com/a', 'x', 1)",
    );
    await query(
      `INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, supporter_name, message, status, created_at)
       VALUES ('don', 'maker', 'live', 'stripe', 3, 1500, '', 'Keep going', 'pending', ?)`,
      [Date.now()],
    );
    expect(await markPaid("don")).toBe(true);
  });

  it("is Someone on the public page and dashboard", async () => {
    const [d] = await listRecentPaid("maker", "live", 5);
    const html = renderToStaticMarkup(<SupportItem name={d.supporterName} units={d.units} message={d.message} at={d.paidAt!} />);
    expect(html).toContain(">Someone</span>");
  });

  it("is Someone on the stream overlay, in Discord and in the creator's email", async () => {
    const { alerts: [alert] } = await alertsAfter({ id: "maker", mode: "live" }, `${Date.now() - 60_000}_a`);
    expect(alert.name).toBe("Someone");

    const item = { supporterName: "", message: "Keep going", units: 3, test: false };
    expect(discordPayload([item], "https://buymeatokens.com/maker").content).toContain("**Someone** bought");

    const email = supportEmail([
      { ...item, id: "don", amountCents: 1500, method: "stripe", paidAt: 1 },
    ]);
    expect(email.subject).toBe("You received $15 from Someone");
    expect(email.text).toContain("Someone (3M tokens");
  });

  it("sends no name to webhooks, the README wall or the payment export", async () => {
    const { rows } = await query("SELECT payload FROM webhook_deliveries");
    expect(JSON.parse(String(rows[0].payload)).data.support.supporter_name).toBeNull();
    expect(await supporterSummary("maker", "live", 12)).toMatchObject({ people: 1, names: [] });
    expect((await listExportRows("maker"))[0].supporterLabel).toBe("anonymous");
  });
});

describe("support time", () => {
  it("marks the relative time up with the exact UTC date and time", () => {
    const at = Date.UTC(2026, 11, 24, 15, 5);
    const html = renderToStaticMarkup(<SupportItem name="Ada" units={3} message="Hi" at={at} />);
    expect(html).toContain('<time dateTime="2026-12-24T15:05:00.000Z" title="Dec 24, 2026, 3:05 PM UTC">');
  });
});

describe("audience disclosure", () => {
  const form = renderToStaticMarkup(
    <SupportForm username="demo" displayName="Ada Lovelace" avatarUrl={null} cardEnabled paypalEnabled={false} usdcAddress={null} disabledReason={null} />,
  );

  it("sits by the fields and describes both of them", () => {
    const [, id] = form.match(/<p id="([^"]+)"[^>]*>Your name and message are public/) ?? [];
    expect(id).toBeDefined();
    expect(form.split(`aria-describedby="${id}"`)).toHaveLength(3);
    for (const part of ["on this page", "on stream", "community notifications", "your name in a README", "“Someone”"]) expect(form).toContain(part);
    expect(form).toMatch(/<a [^>]*href="\/privacy"[^>]*>Privacy Policy<\/a>/);
  });

  it("names the same channels in the Privacy Policy, and says how a note is removed", () => {
    const { markdown } = getLegalDocument("privacy");
    for (const part of ["supporter wall", "stream overlay", "Discord channel", "webhooks", '"Someone"', "search engines", "ask us to remove them"]) {
      expect(markdown).toContain(part);
    }
  });
});
