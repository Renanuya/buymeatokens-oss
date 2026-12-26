import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, userId: "" }));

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
vi.mock("../src/lib/consent", () => ({ assertConsent: () => {} }));
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  const current = async () => (mocks.userId ? users.getUserById(mocks.userId) : null);
  return {
    getCurrentUser: current,
    requireCreator: async () => {
      const user = await current();
      if (!user?.username) throw new Error("REDIRECT /login");
      return user;
    },
  };
});

import { SCHEMA, query } from "../src/lib/db";
import { GET as getDocument } from "../src/app/api/ai-usage/[id]/document/route";
import { GET as getCover } from "../src/app/api/milestone-cover/[id]/route";
import * as actions from "../src/app/dashboard/transparency-actions";
import { FundingSection, ProjectSections } from "../src/components/transparency/public-sections";
import * as usage from "../src/lib/ai-usage";
import { parseFundingForm, raisedForGoal } from "../src/lib/funding";
import * as milestones from "../src/lib/milestones";
import { loadTransparency } from "../src/lib/transparency";
import { parseCents, parseDay } from "../src/lib/transparency-input";
import { getUserById } from "../src/lib/users";

const NOW = Date.now();
const MONTH = new Date(NOW).toISOString().slice(0, 7);
const PDF = new TextEncoder().encode("%PDF-1.7 invoice 4421");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

function form(fields: Record<string, string | Blob>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const expense = (extra: Record<string, string | Blob> = {}) =>
  form({ provider: "anthropic", amount: "12.50", currency: "usd", month: MONTH, description: "private note", ...extra });
const milestone = (extra: Record<string, string> = {}) => form({ title: "Ship v2", status: "planned", isPublic: "on", ...extra });

const as = (id: string) => (mocks.userId = id);
const records = async (id = "ada") => (await usage.listRecords(id)).records;
const list = async (id = "ada") => milestones.listMilestones(id, { publicOnly: false });
const load = async (id = "ada") => loadTransparency((await getUserById(id))!);

async function donation(id: string, extra: { cents?: number; status?: string; mode?: string; currency?: string; at?: number } = {}) {
  await query(
    `INSERT INTO donations (id, creator_id, stripe_mode, units, amount_cents, currency, status, created_at, paid_at)
     VALUES (?, 'ada', ?, 1, ?, ?, ?, ?, ?)`,
    [id, extra.mode ?? "live", extra.cents ?? 500, extra.currency ?? "usd", extra.status ?? "paid", extra.at ?? NOW, extra.at ?? NOW],
  );
}

beforeAll(async () => {
  mocks.db = new PGlite();
  // Twice, because the whole schema runs again on every change.
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec(SCHEMA);
});
afterAll(async () => mocks.db.close());

beforeEach(async () => {
  await query("DELETE FROM donations");
  await query("DELETE FROM users");
  for (const id of ["ada", "eve"]) {
    await query("INSERT INTO users (id, auth_id, username, paypal_email, created_at) VALUES (?, ?, ?, 'a@example.com', ?)", [id, id, id, NOW]);
  }
  as("ada");
});

describe("input parsing", () => {
  it("reads money without rounding errors and refuses anything else", () => {
    expect(parseCents("19.99")).toBe(1999);
    expect(parseCents("0.1")).toBe(10);
    for (const bad of ["0", "-5", "1.999", "1e3", "12,50", "", "99999999"]) expect(parseCents(bad), bad).toBeNull();
  });

  it("refuses dates that don't exist", () => {
    expect(parseDay("2026-02-28")).toBe(Date.UTC(2026, 1, 28));
    expect(parseDay("2026-02-31")).toBeNull();
  });

  it("only links to github.com over https", () => {
    expect(milestones.parseGithubUrl("https://github.com/a/b/pull/3")).not.toBeNull();
    for (const bad of ["javascript:alert(1)", "http://github.com/a/b", "https://github.com.evil.dev/a/b", "https://x@github.com/a/b", "https://github.com/a"]) {
      expect(milestones.parseGithubUrl(bad), bad).toBeNull();
    }
  });
});

describe("AI usage records", () => {
  it("creates, updates and deletes a record", async () => {
    expect(await actions.saveUsageAction(expense())).toEqual({ message: "Record saved." });
    const [record] = await records();
    expect(record).toMatchObject({ amountCents: 1250, provider: "anthropic", verification: "self_reported" });

    await actions.saveUsageAction(expense({ id: record.id, amount: "20" }));
    expect((await records())[0].amountCents).toBe(2000);

    await actions.deleteUsageAction(form({ id: record.id }));
    expect(await records()).toEqual([]);
  });

  it("never takes the verification status or the owner from the form", async () => {
    await actions.saveUsageAction(expense({ verification: "api_verified", creatorId: "eve", document: new File([PDF], "a.pdf") }));
    expect(await records("eve")).toEqual([]);
    // A document alone doesn't make it document-supported: nobody has reviewed it.
    expect((await records())[0]).toMatchObject({ verification: "self_reported", hasDocument: true });
  });

  it("drops an edited record back to self-reported", async () => {
    await actions.saveUsageAction(expense());
    const [record] = await records();
    await query("UPDATE ai_usage_records SET verification = 'api_verified' WHERE id = ?", [record.id]);
    await actions.saveUsageAction(expense({ id: record.id, amount: "999" }));
    expect((await records())[0].verification).toBe("self_reported");
  });

  it("keeps another creator away from a record and its document", async () => {
    await actions.saveUsageAction(expense({ document: new File([PDF], "a.pdf") }));
    const [record] = await records();

    as("eve");
    expect((await actions.saveUsageAction(expense({ id: record.id, amount: "1" }))).error).toBeTruthy();
    await actions.deleteUsageAction(form({ id: record.id }));
    expect(await usage.saveDocument("eve", record.id, PDF)).toBe(false);
    const get = () => getDocument(new Request("http://localhost"), { params: Promise.resolve({ id: record.id }) });
    expect((await get()).status).toBe(404);
    as("");
    expect((await get()).status).toBe(404);

    as("ada");
    expect((await records())[0].amountCents).toBe(1250);
    const response = await get();
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("saves nothing when the document is refused", async () => {
    const svg = new File(["<svg onload=alert(1)>"], "a.pdf", { type: "application/pdf" });
    expect((await actions.saveUsageAction(expense({ document: svg }))).error).toBeTruthy();
    const huge = new File([new Uint8Array(usage.DOCUMENT_MAX_BYTES + 1)], "a.pdf");
    expect((await actions.saveUsageAction(expense({ document: huge }))).error).toBeTruthy();
    expect(await records()).toEqual([]);
  });
});

describe("visibility", () => {
  it("publishes nothing until the creator says so", async () => {
    await actions.saveUsageAction(expense());
    await actions.saveMilestoneAction(form({ title: "Secret", status: "planned" }));
    await actions.saveFundingGoalAction(form({ target: "100", startsOn: "2026-01-01" }));
    expect(await load()).toEqual({ funding: null, milestones: [], usage: null });
  });

  it("shows totals but never descriptions", async () => {
    await actions.saveUsageAction(expense({ document: new File([PDF], "a.pdf") }));
    await actions.saveUsageAction(expense({ currency: "eur", amount: "3" }));
    await actions.setUsagePublicAction(form({ isPublic: "on" }));
    await donation("d1");
    const data = await load();
    // With no monthly goal there is nothing to compare support with, so it isn't sent.
    expect(data.usage?.receivedCents).toBe(0);
    const html = renderToStaticMarkup(<ProjectSections milestones={data.milestones} usage={data.usage} />);
    expect(html).toContain("$12.50 + €3.00");
    expect(html).toContain("Self-reported");
    expect(html).not.toContain("private note");

    await actions.setUsagePublicAction(form({}));
    expect((await load()).usage).toBeNull();
  });
});

describe("milestones", () => {
  it("creates, completes and publishes updates", async () => {
    await actions.saveMilestoneAction(milestone({ progress: "40" }));
    const [created] = await list();
    await actions.saveMilestoneAction(milestone({ id: created.id, status: "completed" }));
    await actions.addUpdateAction(form({ id: created.id, body: "Released." }));
    const [done] = await list();
    expect(done).toMatchObject({ status: "completed", progress: 100 });
    expect(done.completedDate).toBe(Math.floor(NOW / 86_400_000) * 86_400_000);
    expect(done.updates.map((u) => u.body)).toEqual(["Released."]);

    const data = await load();
    const html = renderToStaticMarkup(<ProjectSections milestones={data.milestones} usage={data.usage} />);
    expect(html).toContain("Completed ");
  });

  it("refuses a completion date in the future", () => {
    const parsed = milestones.parseMilestoneForm(milestone({ status: "completed", completedDate: "2099-01-01" }));
    expect(parsed).toHaveProperty("error");
  });

  it("reorders", async () => {
    for (const title of ["a", "b", "c"]) await actions.saveMilestoneAction(milestone({ title }));
    const third = (await list())[2];
    await actions.moveMilestoneAction(form({ id: third.id, direction: "up" }));
    expect((await list()).map((m) => m.title)).toEqual(["a", "c", "b"]);
  });

  it("keeps another creator away", async () => {
    await actions.saveMilestoneAction(milestone());
    const [mine] = await list();
    await actions.addUpdateAction(form({ id: mine.id, body: "Mine" }));
    const [update] = (await list())[0].updates;

    as("eve");
    expect((await actions.saveMilestoneAction(milestone({ id: mine.id, title: "Taken" }))).error).toBeTruthy();
    expect((await actions.addUpdateAction(form({ id: mine.id, body: "Spam" }))).error).toBeTruthy();
    await actions.deleteUpdateAction(form({ id: update.id }));
    await actions.deleteMilestoneAction(form({ id: mine.id }));
    await actions.moveMilestoneAction(form({ id: mine.id, direction: "up" }));
    expect(await milestones.saveCover("eve", mine.id, PNG)).toBe(false);

    const [after] = await list();
    expect(after.title).toBe("Ship v2");
    expect(after.updates).toHaveLength(1);
  });

  it("serves an unpublished cover to its owner only", async () => {
    await actions.saveMilestoneAction(form({ title: "Draft", status: "planned", cover: new File([PNG], "c.png") }));
    const [{ id }] = await list();
    const get = () => getCover(new Request("http://localhost"), { params: Promise.resolve({ id }) });
    expect((await get()).headers.get("cache-control")).toBe("private, no-store");
    as("eve");
    expect((await get()).status).toBe(404);
    as("");
    expect((await get()).status).toBe(404);
  });
});

describe("project funding", () => {
  const goal = () => {
    const parsed = parseFundingForm(form({ target: "100", startsOn: "2026-03-01", endsOn: "2026-03-31", isPublic: "on" }));
    if ("error" in parsed) throw new Error(parsed.error);
    return parsed.value;
  };

  it("counts only confirmed live dollar payments inside the period", async () => {
    await donation("first-day", { at: Date.UTC(2026, 2, 1) });
    await donation("last-moment", { at: Date.UTC(2026, 3, 1) - 1 });
    await donation("too-late", { at: Date.UTC(2026, 3, 1) });
    await donation("too-early", { at: Date.UTC(2026, 2, 1) - 1 });
    await donation("unpaid", { status: "pending", at: Date.UTC(2026, 2, 5) });
    await donation("sandbox", { mode: "test", at: Date.UTC(2026, 2, 5) });
    await donation("other-currency", { currency: "eur", at: Date.UTC(2026, 2, 5) });
    expect(await raisedForGoal("ada", "live", goal())).toEqual({ cents: 1000, supporters: 2 });
  });

  it("shows what is left of the target", async () => {
    await donation("d1", { at: Date.UTC(2026, 2, 5), cents: 2500 });
    await actions.saveFundingGoalAction(form({ target: "100", startsOn: "2026-03-01", isPublic: "on", raised: "1000000" }));
    const html = renderToStaticMarkup(<FundingSection funding={(await load()).funding} />);
    expect(html).toContain("$75.00 to go");
    expect(html).toContain('aria-valuenow="25"');
  });

  it("refuses an end before the start", () => {
    expect(parseFundingForm(form({ target: "5", startsOn: "2026-03-02", endsOn: "2026-03-01" }))).toHaveProperty("error");
  });
});

it("removes everything with the account", async () => {
  await actions.saveUsageAction(expense({ document: new File([PDF], "a.pdf") }));
  await actions.saveMilestoneAction(milestone());
  await query("DELETE FROM users WHERE id = 'ada'");
  for (const table of ["ai_usage_records", "ai_usage_documents", "project_milestones"]) {
    expect((await query(`SELECT * FROM ${table}`)).rows, table).toEqual([]);
  }
});
