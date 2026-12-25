import { appUrl } from "./config";
import { BADGE_REMINDER_TEMPLATE, REMINDER_TEMPLATE, deliverOnce, type CreatorEmailResult } from "./creator-emails";
import { query, str } from "./db";
import { emailConfigured, liveEmailEnabled } from "./email";
import { readmePreview, renderEmail } from "./email-layout";
import { oneLine, shortName } from "./format";
import { TERMS_VERSION } from "./legal/config";
import { integrationRepo } from "./readme-integration";
import { USDC_PAUSED } from "./usdc-status";

// One reminder, ever, to a creator whose page can take support but whose README was read and has no badge. It goes by the
// README check (src/lib/creator-readme-checks.ts), not by "Copy", and uses its own slot of the setup emails' delivery claims.

const DAY = 86_400_000;
/** The time a creator gets after finishing setup, and after the setup reminder, before this email. */
export const BADGE_REMINDER_GAP = 7 * DAY;
/** Only a README read this recently counts, so the email never goes by an old answer. */
export const BADGE_CHECK_FRESH = 6 * 60 * 60 * 1000;
/** Sends in any 24 hours, one per tick. Everyone else waits for their next weekly check. */
export const BADGE_REMINDERS_PER_DAY = 10;
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;

export function badgeReminderEmail(creator: { name: string; username: string; repo: string }) {
  const name = shortName(oneLine(creator.name)) || creator.username;
  const content = {
    subject: "Your README doesn't have your badge yet",
    preheader: `We looked at the README in ${creator.repo} and didn't find it.`,
    eyebrow: "Your README badge",
    heading: "Let people find your page.",
    paragraphs: [
      `Your page can receive support, but we didn't find a link to it in the README of ${creator.repo}.`,
      "You can add your badge from your dashboard, or copy its Markdown. If you've added it in the last few hours, you can ignore this email.",
    ],
    footer: "A one-time reminder about your README badge. We won't send it again.",
  };
  const button = { label: "Add my README badge", url: `${appUrl()}/dashboard#readme-badge` };
  const text = [`Hi ${name},`, "", content.heading, "", ...content.paragraphs.flatMap((p) => [p, ""]),
    `${button.label}: ${button.url}`, "", "Stuck on anything? Just reply to this email.", "",
    "Renan", "Founder, buymeatokens", "", content.footer].join("\n");
  const html = renderEmail({ ...content, title: content.subject, greeting: `Hi ${name},`, visual: readmePreview(), button });
  return { subject: content.subject, preheader: content.preheader, text, html };
}

/**
 * Called every minute by the email worker; sends at most one. Everything is read again right before the claim.
 * The setup reminder has to be over for good (sent, cancelled or given up) and a week old, so the two can never cross.
 */
export async function processBadgeReminders(deadline = Infinity): Promise<Partial<Record<CreatorEmailResult, number>>> {
  const now = Date.now();
  if (!liveEmailEnabled() || !emailConfigured() || now >= deadline) return {};
  const due = await query(
    `SELECT u.id, u.display_name, u.username, u.email, u.project_url, c.selected_repo
     FROM creator_readme_checks c JOIN users u ON u.id = c.user_id
     LEFT JOIN creator_email_flows f ON f.user_id = u.id
     LEFT JOIN creator_email_deliveries r ON r.user_id = u.id AND r.template = ?
     LEFT JOIN creator_email_deliveries d ON d.user_id = u.id AND d.template = ?
     WHERE c.status = 'not_integrated' AND c.completed_at > ? AND c.selected_repo IS NOT NULL
       AND u.auth_id LIKE 'github:%' AND u.username IS NOT NULL AND NULLIF(u.email, '') IS NOT NULL AND u.setup_done_at <= ?
       AND u.support_emails AND u.terms_version = ? AND u.terms_accepted_at IS NOT NULL AND u.age_confirmed_at IS NOT NULL
       AND (NULLIF(u.paypal_email, '') IS NOT NULL
         OR (NULLIF(u.stripe_key_enc, '') IS NOT NULL AND u.stripe_mode IS DISTINCT FROM 'test')${USDC_PAUSED ? "" : " OR NULLIF(u.usdc_address, '') IS NOT NULL"})
       AND (f.user_id IS NULL OR f.reminder_completed_at IS NOT NULL OR r.status IN ('sending', 'unknown')
         OR (r.status = 'failed' AND r.attempt_count >= ?))
       AND COALESCE(r.attempted_at, 0) <= ?
       AND (d.user_id IS NULL OR (d.status = 'failed' AND d.attempt_count < ? AND d.attempted_at <= ?))
       AND (SELECT COUNT(*) FROM creator_email_deliveries WHERE template = ? AND attempted_at > ?) < ?
     ORDER BY c.completed_at ASC, u.id ASC`,
    [REMINDER_TEMPLATE, BADGE_REMINDER_TEMPLATE, now - BADGE_CHECK_FRESH, now - BADGE_REMINDER_GAP, TERMS_VERSION, MAX_ATTEMPTS,
      now - BADGE_REMINDER_GAP, MAX_ATTEMPTS, now - RETRY_DELAY, BADGE_REMINDER_TEMPLATE, now - DAY, BADGE_REMINDERS_PER_DAY],
  );
  // A project changed since the check was never read, so it waits for the next one.
  const r = due.rows.find((row) => integrationRepo(str(row.project_url) ?? "") === row.selected_repo);
  if (!r) return {};
  const message = badgeReminderEmail({ name: String(r.display_name), username: String(r.username), repo: String(r.selected_repo) });
  const result = await deliverOnce({ userId: String(r.id), template: BADGE_REMINDER_TEMPLATE, to: String(r.email), ...message });
  return { [result]: 1 };
}
