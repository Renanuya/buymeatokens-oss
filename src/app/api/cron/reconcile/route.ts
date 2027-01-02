import { pruneCheckoutLimits } from "@/lib/checkout-limit";
import { safeEqual } from "@/lib/crypto";
import { pruneDiscordReports } from "@/lib/discord-reports";
import { pruneUnpaidDonations } from "@/lib/donations";
import { pruneVisitorMarks } from "@/lib/page-visits";
import { syncAll, syncRefunds } from "@/lib/reconcile";
import { pruneEndedSessions } from "@/lib/session";
import { recheckUsdcPayments } from "@/lib/usdc-payments";
import { pruneOpsEvents, reportError } from "@/lib/ops";
import { pruneReportTexts } from "@/lib/reports";
import { pruneReleasedUsernames } from "@/lib/users";
import { pruneWebhookDeliveries } from "@/lib/webhook-delivery";

export const maxDuration = 60;

/**
 * Confirms pending Stripe payments, takes refunds made in Stripe off the totals, and re-checks USDC payments left open (RPC errors, not mined yet) whose supporters never returned to the thank-you page.
 * The existing daily Vercel Cron calls this with "Authorization: Bearer <CRON_SECRET>".
 * Creator onboarding emails use their own minute worker at /api/cron/emails.
 * It also deletes the page analytics' visitor marks from earlier days, in case no visit did that today, and operator
 * alert groups not seen for 30 days, webhook deliveries finished more than 30 days ago, and the held names of accounts deleted more than 30 days ago,
 * the checkout and report counts of past hours, what reporters typed about reports closed more than 90 days ago, and checkouts nobody paid in 35 days.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const started = Date.now();
  await pruneVisitorMarks().catch((error) => reportError("[cron] visitor marks", error));
  await pruneOpsEvents().catch((error) => reportError("[cron] prune alerts", error));
  await pruneDiscordReports().catch((error) => reportError("[cron] prune discord reports", error));
  await pruneWebhookDeliveries().catch((error) => reportError("[cron] prune webhooks", error));
  await pruneReleasedUsernames().catch((error) => reportError("[cron] prune released names", error));
  await pruneCheckoutLimits().catch((error) => reportError("[cron] prune checkout limits", error));
  await pruneEndedSessions().catch((error) => reportError("[cron] prune ended sessions", error));
  await pruneReportTexts().catch((error) => reportError("[cron] prune report texts", error));
  // A Stripe outage must not use up the whole function; what's left is picked up on the next run or dashboard visit.
  const stripeBudget = AbortSignal.timeout(30_000);
  const stripe = await syncAll(stripeBudget);
  const refunds = await syncRefunds(null, stripeBudget).catch((error) => reportError("[cron] stripe refunds", error));
  // After Stripe, so slow RPCs can't starve the Stripe reconciliation, and with what is left of the function's time.
  const budgetMs = Math.max(0, Math.min(20_000, 50_000 - (Date.now() - started)));
  const usdc = await recheckUsdcPayments(Date.now(), 200, budgetMs).catch((error) => reportError("[cron] usdc recheck", error));
  // Last, so a large clean-up can't hold up confirming payments.
  await pruneUnpaidDonations().catch((error) => reportError("[cron] prune unpaid checkouts", error));
  return Response.json({ ...stripe, refunds, usdc });
}
