import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite }));
vi.mock("../src/lib/db", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/lib/db")>(),
  query: async (sql: string, args: unknown[] = []) => {
    let index = 0;
    const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
}));

import { SCHEMA, query } from "../src/lib/db";
import { getCreatorActivation } from "../src/lib/creator-activation";
import { createPendingDonation, markPaid, markPaypalPaid, recordUsdcDonation } from "../src/lib/donations";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { SETUP_FLOW_VERSION, SETUP_STEPS, resumePath } from "../src/lib/setup";
import { advanceSetup, claimUsername, getUserById, setPaypalEmail, setProject, setStripeKey, setUsdcAddress, upsertAuthUser } from "../src/lib/users";

const NOW = 1_800_000_000_000;
async function signup(authId = "github:maker") {
  return upsertAuthUser({ authId, login: "maker", email: "maker@example.com", name: "Maker", avatarUrl: null });
}
async function page(id: string) {
  await claimUsername(id, "maker", "Maker", { version: TERMS_VERSION, acceptedAt: NOW });
  await setProject(id, "https://github.com/maker/tool", "Tool");
}
async function payment(id: string, activationCohort?: "test" | "internal", stripeMode: "live" | "test" = "live") {
  return createPendingDonation({ creatorId: id, stripeMode, units: 1, amountCents: 500,
    supporterName: "", message: "", activationCohort });
}
async function verifiedReadme(username = "maker") {
  await query(`INSERT INTO readme_integrations (repo, status, usernames, checked_at, last_integrated_at)
    VALUES ('maker/tool', 'integrated', ?, ?, ?)`, [JSON.stringify([username]), NOW, NOW]);
}
beforeAll(async () => { mocks.db = new PGlite(); await mocks.db.exec(SCHEMA); });
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users, readme_integrations CASCADE");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await mocks.db.close(); });

describe("independent creator activation facts", () => {
  it("tracks an unclaimed draft and consent without inferring setup completion", async () => {
    const user = await signup();
    expect(await getCreatorActivation(user.id)).toMatchObject({
      page: { status: "draft", coreComplete: false, missing: ["name", "consent", "project"] },
      payment: { liveConfigured: false, capability: "unknown" },
      distribution: { status: "not_checked" }, firstSupport: { status: "none_recorded" },
      cohort: { classification: "live", eligibleForLiveMetrics: true, flowVersion: SETUP_FLOW_VERSION, completionSource: "not_completed" },
      nextAction: "consent", resumeAfterConsent: "name",
    });
    expect(await getCreatorActivation("absent")).toBeNull();
  });

  it("keeps a published page usable after skipped setup while identifying the actual missing action", async () => {
    const user = await signup();
    await claimUsername(user.id, "maker", "Maker", { version: TERMS_VERSION, acceptedAt: NOW });
    await advanceSetup(user.id, SETUP_STEPS.length);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      page: { status: "published", coreComplete: false, missing: ["project"] },
      payment: { liveConfigured: false }, cohort: { completionSource: "observed", setupDoneAt: NOW },
      nextAction: "project",
    });
    expect(resumePath((await getUserById(user.id))!)).toBe("/dashboard");
    await setProject(user.id, "https://github.com/maker/tool", "Tool");
    expect(await getCreatorActivation(user.id)).toMatchObject({ page: { coreComplete: true }, nextAction: "payment" });
    await query("UPDATE users SET terms_version = 'old' WHERE id = ?", [user.id]);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      page: { status: "published" }, nextAction: "consent", resumeAfterConsent: "payment",
    });
  });

  it("never equates saved payment details or a test Stripe key with verified live capability", async () => {
    const user = await signup();
    await page(user.id);
    await setStripeKey(user.id, "synthetic-encrypted-key", "test");
    expect(await getCreatorActivation(user.id)).toMatchObject({
      payment: { configured: { stripe: true }, liveConfigured: false, capability: "unknown" }, nextAction: "payment",
    });
    await setPaypalEmail(user.id, "creator@example.com");
    await setUsdcAddress(user.id, "0x" + "1".repeat(40));
    const state = await getCreatorActivation(user.id);
    expect(state).toMatchObject({
      payment: { configured: { stripe: true, paypal: true, usdc: true }, liveConfigured: true, capability: "unknown" },
      nextAction: "distribution",
    });
    expect(JSON.stringify(state)).not.toMatch(/synthetic-encrypted-key|creator@example\.com|0x1111/);
  });

  it("recognizes confirmed support before README installation without manufacturing verification", async () => {
    const user = await signup();
    await page(user.id);
    const id = await payment(user.id);
    expect(await getCreatorActivation(user.id)).toMatchObject({ firstSupport: { status: "pending" } });
    expect((await Promise.all([markPaid(id), markPaid(id)])).filter(Boolean)).toHaveLength(1);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      firstSupport: { status: "confirmed", confirmedAt: NOW },
      distribution: { status: "not_checked" }, payment: { capability: "unknown" },
    });
  });

  it("does not invent a confirmation timestamp or treat historical unclassified support as absent", async () => {
    const user = await signup();
    await query(`INSERT INTO donations (id, creator_id, stripe_mode, units, amount_cents, status, created_at)
      VALUES ('old', ?, 'live', 1, 500, 'paid', ?)`, [user.id, NOW - 100]);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      firstSupport: { status: "unknown", confirmedAt: null, unclassifiedRecords: 1 },
    });
    await query("UPDATE donations SET activation_cohort = 'live' WHERE id = 'old'");
    expect(await getCreatorActivation(user.id)).toMatchObject({ firstSupport: { status: "confirmed", confirmedAt: null } });
  });
});

describe("cohorts and completion provenance", () => {
  it("upgrades populated pre-contract tables twice without rewriting existing page or payment facts", async () => {
    const legacy = new PGlite();
    try {
      await legacy.exec(SCHEMA.split("-- Activation provenance")[0]);
      await legacy.exec(`INSERT INTO users (id, auth_id, username, project_url, setup_done_at, setup_progress, created_at)
        VALUES ('old', 'github:old', 'old', 'https://example.com/project', 7, 8, 1),
               ('partial', 'github:partial', 'partial', NULL, NULL, 3, 2);
        INSERT INTO donations (id, creator_id, stripe_mode, units, amount_cents, status, created_at, paid_at)
        VALUES ('old-support', 'old', 'live', 1, 500, 'paid', 5, 6)`);
      await legacy.exec(SCHEMA);
      await legacy.exec(SCHEMA);
      const accounts = (await legacy.query(`SELECT id, username, setup_done_at, setup_progress, setup_flow_version,
        setup_completion_source, activation_cohort FROM users ORDER BY id`)).rows;
      expect(accounts).toEqual([
        { id: "old", username: "old", setup_done_at: 7, setup_progress: 8, setup_flow_version: null,
          setup_completion_source: "unknown", activation_cohort: "unknown" },
        { id: "partial", username: "partial", setup_done_at: null, setup_progress: 3, setup_flow_version: null,
          setup_completion_source: "unknown", activation_cohort: "unknown" },
      ]);
      const support = (await legacy.query("SELECT status, paid_at, activation_cohort FROM donations")).rows;
      expect(support).toEqual([{ status: "paid", paid_at: 6, activation_cohort: "unknown" }]);
    } finally { await legacy.close(); }
  });

  it("preserves historical records and explicit annotations through migration, login and repeated completion", async () => {
    await query(`INSERT INTO users (id, auth_id, username, display_name, project_url, setup_done_at, created_at)
      VALUES ('old', 'github:maker', 'old-maker', 'Original', 'https://example.com/project', 7, 1)`);
    await mocks.db.exec(SCHEMA);
    await mocks.db.exec(SCHEMA);
    const login = await signup();
    expect(login).toMatchObject({ id: "old", setupDoneAt: 7, setupFlowVersion: null,
      setupCompletionSource: "unknown", activationCohort: "unknown" });
    await advanceSetup("old", 8);
    await query("UPDATE users SET activation_cohort = 'internal', setup_completion_source = 'legacy_backfill' WHERE id = 'old'");
    await signup();
    await advanceSetup("old", 8);
    expect(await getCreatorActivation("old")).toMatchObject({
      page: { status: "published" },
      cohort: { classification: "internal", eligibleForLiveMetrics: false, flowVersion: null,
        completionSource: "legacy_backfill", setupDoneAt: 7 },
    });
    expect(await getUserById("old")).toMatchObject({ username: "old-maker", displayName: "Original",
      projectUrl: "https://example.com/project" });
  });

  it("writes the first observed completion once across concurrent requests and later retries", async () => {
    const user = await signup();
    await page(user.id);
    await Promise.all([advanceSetup(user.id, 8), advanceSetup(user.id, 7), advanceSetup(user.id, 8)]);
    vi.mocked(Date.now).mockReturnValue(NOW + 1000);
    await advanceSetup(user.id, 8);
    expect(await getUserById(user.id)).toMatchObject({
      setupProgress: 8, setupDoneAt: NOW, setupCompletionSource: "observed", setupFlowVersion: SETUP_FLOW_VERSION,
    });
  });

  it("explicitly excludes development accounts without an identity allowlist", async () => {
    const user = await signup("dev:synthetic");
    expect(await getCreatorActivation(user.id)).toMatchObject({
      cohort: { classification: "test", eligibleForLiveMetrics: false },
    });
  });

  it("excludes test/internal payment records even when provider mode is live", async () => {
    const user = await signup();
    const ids = await Promise.all([payment(user.id, undefined, "test"), payment(user.id, "test"), payment(user.id, "internal")]);
    await Promise.all(ids.map(id => markPaid(id)));
    expect(await getCreatorActivation(user.id)).toMatchObject({
      firstSupport: { status: "none_recorded", confirmedAt: null, unclassifiedRecords: 0 },
    });
    const paypal = await createPendingDonation({ creatorId: user.id, stripeMode: "live", method: "paypal",
      units: 1, amountCents: 500, supporterName: "", message: "", activationCohort: "internal" });
    expect((await Promise.all([markPaypalPaid(paypal, "synthetic-txn", 500, 1), markPaypalPaid(paypal, "synthetic-txn", 500, 1)]))
      .filter(Boolean)).toHaveLength(1);
    const usdc = { creatorId: user.id, txHash: "synthetic-chain-hash", units: 1, amountCents: 500,
      supporterName: "", message: "", activationCohort: "test" as const };
    expect((await Promise.all([recordUsdcDonation(usdc), recordUsdcDonation(usdc)])).filter(Boolean)).toHaveLength(1);
    expect(await getCreatorActivation(user.id)).toMatchObject({ firstSupport: { status: "none_recorded" } });
    const rows = await query("SELECT activation_cohort FROM donations WHERE creator_id = ? ORDER BY id", [user.id]);
    expect(rows.rows.every(row => row.activation_cohort === "test" || row.activation_cohort === "internal")).toBe(true);
  });
});

describe("bounded README evidence", () => {
  it("never counts copying as integration, and checks positive evidence against the current handle", async () => {
    const user = await signup();
    await page(user.id);
    await query("INSERT INTO badge_copy_stats (user_id, style, first_copied_at, last_copied_at) VALUES (?, 'button', ?, ?)",
      [user.id, NOW, NOW]);
    expect(await getCreatorActivation(user.id)).toMatchObject({ distribution: { status: "not_checked" } });
    await verifiedReadme("someone-else");
    expect((await getCreatorActivation(user.id))?.distribution.status).not.toBe("verified");
    await query("UPDATE readme_integrations SET usernames = '[\"maker\"]' WHERE repo = 'maker/tool'");
    expect(await getCreatorActivation(user.id)).toMatchObject({
      distribution: { status: "verified", scope: "repository", inspectedRepositories: 1, verifiedAt: NOW },
    });
    await query("UPDATE users SET username = 'new-handle' WHERE id = ?", [user.id]);
    expect((await getCreatorActivation(user.id))?.distribution.status).not.toBe("verified");
  });

  it("keeps zero inspected repositories and upstream failures separate from scoped negative evidence", async () => {
    const user = await signup();
    await page(user.id);
    await query(`INSERT INTO creator_readme_checks (user_id, due_at, status, completed_at)
      VALUES (?, ?, 'not_integrated', ?)`, [user.id, NOW, NOW]);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      distribution: { status: "unknown", inspectedRepositories: 0 },
    });
    await query("UPDATE creator_readme_checks SET checked_count = 2 WHERE user_id = ?", [user.id]);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      distribution: { status: "not_found_in_scope", inspectedRepositories: 2 },
    });
    await query("UPDATE creator_readme_checks SET status = 'check_failed' WHERE user_id = ?", [user.id]);
    expect(await getCreatorActivation(user.id)).toMatchObject({ distribution: { status: "unavailable" } });
  });

  it("keeps pending checks and unsuccessful payments independent, and reaches no next action from actual fields", async () => {
    const user = await signup();
    await page(user.id);
    await setPaypalEmail(user.id, "creator@example.com");
    await query("INSERT INTO creator_readme_checks (user_id, due_at) VALUES (?, ?)", [user.id, NOW]);
    const id = await payment(user.id);
    await query("UPDATE donations SET status = 'expired' WHERE id = ?", [id]);
    expect(await getCreatorActivation(user.id)).toMatchObject({
      firstSupport: { status: "not_confirmed" }, distribution: { status: "pending" }, nextAction: "distribution",
    });
    await verifiedReadme();
    expect(await getCreatorActivation(user.id)).toMatchObject({
      cohort: { completionSource: "not_completed" }, nextAction: null, payment: { capability: "unknown" },
      distribution: { status: "verified" },
    });
  });
});
