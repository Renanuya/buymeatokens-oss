import { processArticleNotices } from "@/lib/article-notices";
import { safeEqual } from "@/lib/crypto";
import { processCreatorEmails } from "@/lib/creator-emails";
import { EMAIL_TIMEOUT_MS } from "@/lib/email";
import { processOpsAlerts, recordOpsEvent, reportError } from "@/lib/ops";
import { processDiscordNotifications } from "@/lib/discord-notifications";
import { processRepoNotices } from "@/lib/repo-notices";
import { processSupportEmails } from "@/lib/support-emails";
import { processUsdcPauseEmails } from "@/lib/usdc-pause-email";
import { processWebhooks } from "@/lib/webhook-delivery";
import { processCreatorReadmeChecks } from "@/lib/creator-readme-checks";

export const maxDuration = 60;

/**
 * The jobs share the function's 60 seconds. Nothing is sent after LAST_START into the tick, and a send takes at most
 * EMAIL_TIMEOUT_MS, so no claimed email is cut off halfway and left as "sending". Each email job also has its own turn,
 * so a slow provider in one can't use up everybody's time. What doesn't fit goes out on the next tick.
 */
const LAST_START_MS = 40_000;
const TURN_MS = { creator: 12_000, usdcPause: 8_000, repoNotices: 8_000, articles: 6_000, support: 15_000, webhooks: 20_000, discord: 15_000 };

/**
 * Called every minute by Supabase pg_cron; separate secret from the payments job.
 * Independent jobs so one failing doesn't stop the others: creator setup emails, the USDC pause notice, notices
 * about projects from someone else's GitHub account (src/lib/repo-notices.ts), support emails to creators (src/lib/support-emails.ts), signed webhooks to creators' endpoints (src/lib/webhook-delivery.ts), the same
 * news in the creator's Discord (src/lib/discord-notifications.ts), news of articles waiting for review to the admins (src/lib/article-notices.ts), automatic README adoption checks and alerts to the
 * operator (src/lib/ops.ts). Alerts go last, so a problem in the first jobs is mailed in the same minute.
 */
export async function POST(req: Request) {
  const startedAt = Date.now();
  const secret = process.env.EMAIL_CRON_SECRET;
  if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const run = async <T,>(tag: string, job: () => Promise<T>): Promise<T | { error: true }> => {
    try {
      return await job();
    } catch (error) {
      await reportError(tag, error);
      return { error: true };
    }
  };
  // Start independently so a busy email/webhook tick cannot starve signup checks. The worker has its own budget.
  const readmeJob = run("[cron] README checks", () => processCreatorReadmeChecks(startedAt + 8000));
  const lastStart = startedAt + LAST_START_MS;
  /** When a job that starts now may start its last send. */
  const until = (turn: number) => Math.min(Date.now() + turn, lastStart);
  const creator = await run("[cron] creator emails", () => processCreatorEmails(undefined, until(TURN_MS.creator)));
  const failed = "failed" in creator ? Number(creator.failed ?? 0) : 0;
  if (failed > 0) await recordOpsEvent("[email] creator email not sent", [`${failed} failed this tick`]);
  const usdcPause = await run("[cron] USDC pause emails", () => processUsdcPauseEmails(undefined, until(TURN_MS.usdcPause)));
  if ("failed" in usdcPause) await recordOpsEvent("[email] USDC pause notice not sent", [`${usdcPause.failed} failed this tick`]);
  const repoNotices = await run("[cron] repo notices", () => processRepoNotices(undefined, until(TURN_MS.repoNotices)));
  if ("failed" in repoNotices) await recordOpsEvent("[email] repo notice not sent", [`${repoNotices.failed} failed this tick`]);
  const support = await run("[cron] support emails", () => processSupportEmails(Date.now(), until(TURN_MS.support)));
  // Its budget is when it has to be done, not when it may start its last send.
  const webhooks = await run("[cron] webhooks", () => processWebhooks(Date.now(), { budgetMs: until(TURN_MS.webhooks) - Date.now() }));
  const discord = await run("[cron] discord", () => processDiscordNotifications(Date.now(), until(TURN_MS.discord)));
  const articles = await run("[cron] article notices", () => processArticleNotices(until(TURN_MS.articles)));
  const readme = await readmeJob;
  // One email at most. After a very slow tick it waits for the next one instead of being cut off.
  const alerts = Date.now() < startedAt + maxDuration * 1000 - EMAIL_TIMEOUT_MS - 1000
    ? await run("[cron] alert emails", () => processOpsAlerts())
    : { sent: 0, groups: 0, reason: "no_time" };
  return Response.json({ ...creator, usdcPause, repoNotices, support, webhooks, discord, articles, readme, alerts }, { headers: { "Cache-Control": "no-store" } });
}
