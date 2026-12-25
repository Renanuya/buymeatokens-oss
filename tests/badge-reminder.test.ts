import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// The one-time README badge reminder, and the weekly README checks that lead to it.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite }));
vi.mock("../src/lib/db", async (original) => ({
  ...await original<typeof import("../src/lib/db")>(),
  query: async (sql: string, args: unknown[] = []) => {
    let i = 0;
    const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++i}`), args);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
}));

import { SCHEMA, query } from "../src/lib/db";
import { BADGE_CHECK_FRESH, BADGE_REMINDERS_PER_DAY, BADGE_REMINDER_GAP, badgeReminderEmail, processBadgeReminders } from "../src/lib/badge-reminder-email";
import { BADGE_REMINDER_TEMPLATE, REMINDER_TEMPLATE, backfillCreatorReminder } from "../src/lib/creator-emails";
import { recordBadgeCopy } from "../src/lib/creator-activity";
import { RECHECK_GAP, RECHECK_INTERVAL, processCreatorReadmeChecks } from "../src/lib/creator-readme-checks";
import { TERMS_VERSION } from "../src/lib/legal/config";

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
let now = NOW;

beforeAll(async () => { mocks.db = new PGlite(); await mocks.db.exec(SCHEMA); });
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users, readme_integrations CASCADE; UPDATE readme_scan_control SET lease = NULL, lease_until = 0, retry_at = 0");
  now = NOW;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.stubEnv("GITHUB_TOKEN", "");
  vi.stubEnv("EMAIL_LIVE_ENABLED", "true");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "test-key");
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
afterAll(async () => { await mocks.db.close(); });

/** A creator who qualifies: PayPal, a GitHub project, setup long done, a fresh check without a badge. */
async function creator(id = "maker", columns: Record<string, unknown> = {}, check: Record<string, unknown> = {}) {
  const insert = async (table: string, row: Record<string, unknown>) =>
    query(`INSERT INTO ${table} (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map(() => "?").join(", ")})`, Object.values(row) as string[]);
  await insert("users", {
    id, auth_id: `github:${id}`, login: id, username: id, display_name: id, email: `${id}@example.com`, project_url: `https://github.com/${id}/project`,
    paypal_email: "pay@example.com", created_at: NOW - 30 * DAY, setup_done_at: NOW - 30 * DAY,
    terms_version: TERMS_VERSION, terms_accepted_at: NOW - 30 * DAY, age_confirmed_at: NOW - 30 * DAY, ...columns,
  });
  await insert("creator_readme_checks", {
    user_id: id, due_at: NOW - 30 * DAY, status: "not_integrated", selected_repo: `${id}/project`, completed_at: NOW - MINUTE, ...check,
  });
}
async function setupReminder(status: string | null, at: number, { completed = status === "sent" ? at : null as number | null, attempts = 1 } = {}) {
  await query("INSERT INTO creator_email_flows (user_id, registered_at, reminder_due_at, reminder_completed_at) VALUES ('maker', ?, ?, ?)", [at, at, completed]);
  if (status) await query("INSERT INTO creator_email_deliveries (user_id, template, status, attempted_at, attempt_count) VALUES ('maker', ?, ?, ?, ?)",
    [REMINDER_TEMPLATE, status, at, attempts]);
}
/** The email provider and GitHub in one: READMEs by repository, 404 for a missing repository. */
function network({ readmes = {}, status = 200 }: { readmes?: Record<string, string | null>; status?: number } = {}) {
  const github: string[] = [];
  const mails: { to: string[]; subject: string; text: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.hostname !== "api.github.com") {
      mails.push(JSON.parse(String(init?.body)));
      return Response.json({ id: "mail" }, { status });
    }
    github.push(url.pathname);
    const repo = url.pathname.replace(/^\/repos\//, "").replace(/\/readme$/, "");
    if (readmes[repo] === null) return new Response(null, { status: 404 });
    return url.pathname.endsWith("/readme") ? new Response(readmes[repo] ?? "# Project") : Response.json({ private: false });
  }));
  return { github, mails };
}
const check = async (id = "maker") => (await query("SELECT * FROM creator_readme_checks WHERE user_id = ?", [id])).rows[0];
const slots = async () => (await query("SELECT user_id, status FROM creator_email_deliveries WHERE template = ?", [BADGE_REMINDER_TEMPLATE])).rows;

describe("the README badge reminder", () => {
  it("goes out once, by the README and not by Copy", async () => {
    await creator();
    await recordBadgeCopy("maker", "button");
    const { mails } = network();
    expect(await processBadgeReminders()).toEqual({ sent: 1 });
    expect(await processBadgeReminders()).toEqual({});
    now += 30 * DAY;
    await query("UPDATE creator_readme_checks SET completed_at = ?", [now]);
    expect(await processBadgeReminders()).toEqual({});
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: ["maker@example.com"], subject: "Your README doesn't have your badge yet" });
    expect(mails[0].text).toContain("maker/project");
  });

  it("is sent once when workers overlap", async () => {
    await creator();
    const { mails } = network();
    await Promise.all(Array.from({ length: 5 }, () => processBadgeReminders()));
    expect(mails).toHaveLength(1);
    expect(await slots()).toEqual([{ user_id: "maker", status: "sent" }]);
  });

  it.each<[string, Record<string, unknown>, Record<string, unknown>]>([
    ["no payment method", { paypal_email: null }, {}],
    ["only a Stripe test key", { paypal_email: null, stripe_key_enc: "x", stripe_mode: "test" }, {}],
    ["only paused USDC", { paypal_email: null, usdc_address: "0x1" }, {}],
    ["no GitHub project", { project_url: null }, { selected_repo: null }],
    ["a project changed since the check", { project_url: "https://github.com/maker/other" }, {}],
    ["emails turned off", { support_emails: false }, {}],
    ["no email", { email: null }, {}],
    ["older Terms", { terms_version: "2020-01-01" }, {}],
    ["no age confirmation", { age_confirmed_at: null }, {}],
    ["a demo account", { auth_id: "dev:maker" }, {}],
    ["setup finished this week", { setup_done_at: NOW - BADGE_REMINDER_GAP + 1 }, {}],
    ["the badge in the README", {}, { status: "integrated" }],
    ["a failed check", {}, { status: "check_failed" }],
    ["a check still running", {}, { status: "pending", completed_at: null }],
    ["an old check", {}, { completed_at: NOW - BADGE_CHECK_FRESH }],
  ])("skips a creator with %s", async (_, columns, checkColumns) => {
    await creator("maker", columns, checkColumns);
    const { mails } = network();
    expect(await processBadgeReminders()).toEqual({});
    expect(mails).toHaveLength(0);
    expect(await slots()).toEqual([]);
  });

  it("accepts a live Stripe key", async () => {
    await creator("maker", { paypal_email: null, stripe_key_enc: "x", stripe_mode: "live" });
    network();
    expect(await processBadgeReminders()).toEqual({ sent: 1 });
  });

  it("keeps seven days from the setup reminder", async () => {
    await creator();
    await setupReminder("sent", NOW - BADGE_REMINDER_GAP + 1);
    network();
    expect(await processBadgeReminders()).toEqual({});
    now++;
    expect(await processBadgeReminders()).toEqual({ sent: 1 });
  });

  it.each<[string, string | null, { completed?: number; attempts?: number }, boolean]>([
    ["not sent yet", null, {}, false],
    ["to be retried", "failed", {}, false],
    ["cancelled", null, { completed: NOW - 20 * DAY }, true],
    ["given up", "failed", { attempts: 3 }, true],
    ["unknown", "unknown", {}, true],
  ])("with the setup reminder %s, sends: %s", async (_, status, options, sends) => {
    await creator();
    await setupReminder(status, NOW - 20 * DAY, options);
    network();
    expect(await processBadgeReminders()).toEqual(sends ? { sent: 1 } : {});
  });

  it("closes the other order too: no backfilled setup reminder after it", async () => {
    await creator();
    await creator("other", {}, { completed_at: NOW - DAY });
    network();
    await processBadgeReminders();
    expect(await backfillCreatorReminder("maker", NOW)).toBe(false);
    expect(await backfillCreatorReminder("other", NOW)).toBe(true);
  });

  it("sends one per tick and ten a day, however long the backlog", async () => {
    for (let i = 0; i < BADGE_REMINDERS_PER_DAY + 3; i++) await creator(`maker${i}`);
    const { mails } = network();
    expect(await processBadgeReminders()).toEqual({ sent: 1 });
    for (let i = 0; i < 20; i++) { now += MINUTE; await processBadgeReminders(); }
    expect(mails).toHaveLength(BADGE_REMINDERS_PER_DAY);
    expect(new Set(mails.map((m) => m.to[0])).size).toBe(BADGE_REMINDERS_PER_DAY);
  });

  it("retries a rejection up to three times and never an unknown outcome", async () => {
    await creator();
    const rejected = network({ status: 422 });
    for (let i = 0; i < 6; i++) { await processBadgeReminders(); now += 5 * MINUTE; }
    expect(rejected.mails).toHaveLength(3);
    await query("DELETE FROM creator_email_deliveries");
    const unknown = network({ status: 500 });
    for (let i = 0; i < 6; i++) { await processBadgeReminders(); now += 5 * MINUTE; }
    expect(unknown.mails).toHaveLength(1);
  });

  it("sends nothing in test mode or after its time is up", async () => {
    await creator();
    const { mails } = network();
    expect(await processBadgeReminders(NOW)).toEqual({});
    vi.stubEnv("EMAIL_LIVE_ENABLED", "false");
    expect(await processBadgeReminders()).toEqual({});
    expect(mails).toHaveLength(0);
  });

  it("has one link and escapes the name", () => {
    const { html } = badgeReminderEmail({ name: "<b>Ada</b>", username: "ada", repo: "ada/engine" });
    expect(html.match(/href="/g)).toHaveLength(1);
    expect(html).not.toContain("<b>Ada");
  });
});

describe("weekly README checks", () => {
  const old = { completed_at: NOW - RECHECK_INTERVAL };

  it("reads the saved project again after a week, with two requests, and stops once the badge is there", async () => {
    await creator("maker", { project_url: "https://github.com/maker/moved" }, { completed_at: NOW - RECHECK_INTERVAL + 1 });
    const readmes: Record<string, string> = {};
    const { github } = network({ readmes });
    await processCreatorReadmeChecks();
    expect(github).toEqual([]);
    now += MINUTE + 1;
    await processCreatorReadmeChecks();
    expect(github).toEqual(["/repos/maker/moved", "/repos/maker/moved/readme"]);
    expect(await check()).toMatchObject({ status: "not_integrated", selected_repo: "maker/moved", completed_at: now });
    now += RECHECK_INTERVAL;
    readmes["maker/moved"] = "https://buymeatokens.com/maker";
    await processCreatorReadmeChecks();
    expect((await check()).status).toBe("integrated");
    now += RECHECK_INTERVAL;
    await processCreatorReadmeChecks();
    expect(github).toHaveLength(4);
  });

  it("starts one creator every ten minutes, also when workers overlap", async () => {
    for (const id of ["a11", "b11", "c11"]) await creator(id, {}, old);
    const { github } = network();
    await Promise.all([processCreatorReadmeChecks(), processCreatorReadmeChecks()]);
    for (let i = 0; i < 9; i++) { now += MINUTE; await processCreatorReadmeChecks(); }
    expect(github).toHaveLength(2);
    now = NOW + RECHECK_GAP + 1;
    await processCreatorReadmeChecks();
    expect(github).toHaveLength(4);
  });

  it("lets a signup check go first", async () => {
    await creator("old", {}, old);
    await creator("fresh", { setup_done_at: NOW - HOUR }, { status: "pending", completed_at: null, due_at: NOW });
    const { github } = network({ readmes: { "fresh/project": "https://buymeatokens.com/fresh" } });
    await processCreatorReadmeChecks();
    expect(github).toEqual(["/repos/fresh/project", "/repos/fresh/project/readme"]);
    expect((await check("old")).status).toBe("not_integrated");
  });

  it("waits out GitHub's cooldown", async () => {
    await creator("maker", {}, old);
    await query("UPDATE readme_scan_control SET retry_at = ?", [NOW + HOUR]);
    const { github } = network();
    await processCreatorReadmeChecks();
    expect(github).toEqual([]);
    expect((await check()).status).toBe("not_integrated");
    now += HOUR;
    await processCreatorReadmeChecks();
    expect(github).toHaveLength(2);
  });

  it("stops asking for a deleted repository after an hour, until next week", async () => {
    await creator("maker", {}, old);
    const { github } = network({ readmes: { "maker/project": null } });
    for (let i = 0; i < 3 * 60; i++) { await processCreatorReadmeChecks(); now += MINUTE; }
    const tries = github.length;
    expect(tries).toBeLessThanOrEqual(13);
    expect(await check()).toMatchObject({ status: "check_failed" });
    now += DAY;
    await processCreatorReadmeChecks();
    expect(github).toHaveLength(tries);
    now += RECHECK_INTERVAL;
    await processCreatorReadmeChecks();
    expect(github).toHaveLength(tries + 1);
  });

  it("leads to one reminder for a creator from before both existed", async () => {
    await creator("maker", {}, { completed_at: NOW - 20 * DAY });
    const { mails } = network();
    expect(await processBadgeReminders()).toEqual({});
    await processCreatorReadmeChecks();
    expect(await processBadgeReminders()).toEqual({ sent: 1 });
    now += RECHECK_INTERVAL + MINUTE;
    await processCreatorReadmeChecks();
    expect((await check()).completed_at).toBe(now);
    expect(await processBadgeReminders()).toEqual({});
    expect(mails).toHaveLength(1);
  });
});
