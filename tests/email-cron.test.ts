import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

// The minute worker's 60 seconds, with every job as slow as it can be. Time is faked: a job that respects its deadline
// starts its last send just before it, and that send takes the longest a send can.

const mocks = vi.hoisted(() => ({ now: 0, log: [] as { job: string; startedAt: number }[] }));

/** A job that keeps sending until its deadline (or `max` sends), each send taking the full `sendMs`. */
const slow = vi.hoisted(() => (job: string, sendMs: number, max: number) => (deadline: number) => {
  for (let i = 0; i < max && mocks.now < deadline; i++) {
    mocks.log.push({ job, startedAt: mocks.now });
    mocks.now += sendMs;
  }
  return { sent: 0 };
});

vi.mock("../src/lib/creator-emails", () => ({ processCreatorEmails: async (_: number, deadline = Infinity) => slow("creator", 8600, 5)(deadline) }));
vi.mock("../src/lib/usdc-pause-email", () => ({ processUsdcPauseEmails: async (_: number, deadline = Infinity) => slow("usdc", 8600, 5)(deadline) }));
vi.mock("../src/lib/repo-notices", () => ({ processRepoNotices: async (_: number, deadline = Infinity) => slow("repos", 8600, 5)(deadline) }));
vi.mock("../src/lib/support-emails", () => ({ processSupportEmails: async (_: number, deadline = Infinity) => slow("support", 8400, 10)(deadline) }));
vi.mock("../src/lib/webhook-delivery", () => ({
  processWebhooks: async (now: number, { budgetMs = 20_000 } = {}) => slow("webhooks", 5000, 4)(now + budgetMs - 6000),
}));
vi.mock("../src/lib/discord-notifications", () => ({ processDiscordNotifications: async (_: number, deadline = Infinity) => slow("discord", 5000, 5)(deadline) }));
vi.mock("../src/lib/article-notices", () => ({ processArticleNotices: async (deadline = Infinity) => slow("articles", 8600, 5)(deadline) }));
vi.mock("../src/lib/creator-readme-checks", () => ({ processCreatorReadmeChecks: async () => ({ checked: 0 }) }));
vi.mock("../src/lib/ops", () => ({
  processOpsAlerts: async () => slow("alerts", 8000, 1)(Infinity),
  recordOpsEvent: vi.fn(),
  reportError: vi.fn(),
}));

import { POST, maxDuration } from "../src/app/api/cron/emails/route";

const START = 1_800_000_000_000;
const tick = () => POST(new Request("http://localhost/api/cron/emails", { method: "POST", headers: { authorization: "Bearer s" } }));

beforeEach(() => {
  mocks.now = START;
  mocks.log = [];
  vi.stubEnv("EMAIL_CRON_SECRET", "s");
  vi.spyOn(Date, "now").mockImplementation(() => mocks.now);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("the minute worker", () => {
  it("finishes inside the function's time even when every provider is slow", async () => {
    expect((await tick()).status).toBe(200);
    expect(mocks.now - START).toBeLessThanOrEqual((maxDuration - 2) * 1000);
    // One slow job doesn't use up everybody's time: support emails and alerts still get theirs.
    const jobs = mocks.log.map((s) => s.job);
    expect(jobs).toEqual(expect.arrayContaining(["creator", "usdc", "repos", "support", "alerts"]));
  });

  it("leaves the alerts for the next tick rather than starting one it can't finish", async () => {
    vi.spyOn(Date, "now").mockImplementation(() => (mocks.log.length ? START + 52_000 : START));
    expect(await (await tick()).json()).toMatchObject({ alerts: { reason: "no_time" } });
    expect(mocks.log.map((s) => s.job)).not.toContain("alerts");
  });
});
