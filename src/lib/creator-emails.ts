import { appUrl } from "./config";
import { num, query, str } from "./db";
import { deliverEmail, emailConfigured, liveEmailEnabled, testEmailRecipient } from "./email";
import { methodList, readmePreview, renderEmail, stepList, type Method, type Step } from "./email-layout";
import { oneLine, shortName } from "./format";
import { USDC_PAUSED } from "./usdc-status";

export const WELCOME_TEMPLATE = "creator-welcome-v2";
export const REMINDER_TEMPLATE = "creator-followup-v2";
/** Part of preview-test slot names, so each new design can be test-sent once more. Live slots never change with it. */
const EMAIL_DESIGN = "site-v3";
export const REMINDER_DELAY = 60 * 60 * 1000;
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;

/** In the words of the Payments page. */
export const PAYPAL: Method = { name: "PayPal", detail: "PayPal balance and cards" };
export const STRIPE: Method = { name: "Stripe", detail: "Cards, Apple Pay and Google Pay" };
const PAYMENT_OPTIONS: Method[] = [PAYPAL, STRIPE, ...(USDC_PAUSED ? [] : [{ name: "USDC on Base", detail: "Straight to your crypto wallet" }])];
const PAYMENT_OPTIONS_TEXT = USDC_PAUSED ? "PayPal or Stripe" : "PayPal, Stripe or USDC on Base";
const PAID_TO = USDC_PAUSED ? "Supporters pay straight to your own account." : "Supporters pay straight to your own account or wallet.";

export type CreatorEmailKind = "welcome" | "payment" | "badge";
export type CreatorEmailResult = "sent" | "skipped" | "not_configured" | "failed" | "unknown" | "test_mode";
export type CreatorEmailRecipient = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  copied: boolean;
  hasPaymentMethod: boolean;
  enrolled: boolean;
  /** 'signup' = welcome + reminder; 'backfill' = existing account, reminder only. */
  source: "signup" | "backfill" | null;
  reminderDueAt: number | null;
  reminderCompletedAt: number | null;
  reminderKind: "payment" | "badge" | null;
  welcomeStatus: string | null;
  reminderStatus: string | null;
};

export async function getCreatorEmailRecipient(userId: string): Promise<CreatorEmailRecipient | null> {
  const result = await query(
    `SELECT u.id, u.display_name, u.username, u.email,
       EXISTS (SELECT 1 FROM badge_copy_stats WHERE user_id = u.id) AS copied,
       (NULLIF(u.stripe_key_enc, '') IS NOT NULL OR NULLIF(u.paypal_email, '') IS NOT NULL${USDC_PAUSED ? "" : " OR NULLIF(u.usdc_address, '') IS NOT NULL"}) AS has_payment_method,
       f.user_id AS enrolled, f.source, f.reminder_due_at, f.reminder_completed_at, f.reminder_kind,
       w.status AS welcome_status, r.status AS reminder_status
     FROM users u
     LEFT JOIN creator_email_flows f ON f.user_id = u.id
     LEFT JOIN creator_email_deliveries w ON w.user_id = u.id AND w.template = ?
     LEFT JOIN creator_email_deliveries r ON r.user_id = u.id AND r.template = ?
     WHERE u.id = ? AND u.auth_id LIKE 'github:%' AND NULLIF(u.email, '') IS NOT NULL`,
    [WELCOME_TEMPLATE, REMINDER_TEMPLATE, userId],
  );
  const r = result.rows[0];
  return r ? {
    id: String(r.id), name: String(r.display_name), username: str(r.username), email: String(r.email),
    copied: Boolean(r.copied), hasPaymentMethod: Boolean(r.has_payment_method), enrolled: Boolean(r.enrolled),
    source: r.source === "signup" || r.source === "backfill" ? r.source : null,
    reminderDueAt: num(r.reminder_due_at), reminderCompletedAt: num(r.reminder_completed_at),
    reminderKind: r.reminder_kind === "payment" || r.reminder_kind === "badge" ? r.reminder_kind : null,
    welcomeStatus: str(r.welcome_status), reminderStatus: str(r.reminder_status),
  } : null;
}

/** Called only on the first GitHub login, before returning the login response. */
export async function enrollCreatorEmails(userId: string): Promise<void> {
  await query(
    `INSERT INTO creator_email_flows (user_id, registered_at, reminder_due_at)
     SELECT id, created_at, created_at + ? FROM users
     WHERE id = ? AND auth_id LIKE 'github:%'
     ON CONFLICT (user_id) DO NOTHING`,
    [REMINDER_DELAY, userId],
  );
}

/** Existing GitHub accounts with an email, outside the flow, that still miss a setup step. */
export async function backfillCandidates(): Promise<{ id: string; login: string; kind: "payment" | "badge" }[]> {
  const result = await query(
    `SELECT u.id, u.login FROM users u LEFT JOIN creator_email_flows f ON f.user_id = u.id
     WHERE u.auth_id LIKE 'github:%' AND NULLIF(u.email, '') IS NOT NULL AND f.user_id IS NULL
     ORDER BY u.created_at ASC, u.id ASC`,
  );
  const candidates: { id: string; login: string; kind: "payment" | "badge" }[] = [];
  for (const row of result.rows) {
    const user = await getCreatorEmailRecipient(String(row.id));
    const kind = user ? nextReminderKind(user) : null;
    if (user && kind) candidates.push({ id: user.id, login: str(row.login) ?? user.username ?? user.id, kind });
  }
  return candidates;
}

/**
 * Operator backfill for an account that registered before the flow existed: one reminder for its
 * missing step at `dueAt` (the creator's local morning), never a welcome. The step is re-checked
 * at send time, so finishing setup first cancels it. Returns false if the account is already enrolled.
 */
export async function backfillCreatorReminder(userId: string, dueAt: number): Promise<boolean> {
  const result = await query(
    `INSERT INTO creator_email_flows (user_id, registered_at, reminder_due_at, source)
     SELECT id, created_at, ?, 'backfill' FROM users
     WHERE id = ? AND auth_id LIKE 'github:%' AND NULLIF(email, '') IS NOT NULL
     ON CONFLICT (user_id) DO NOTHING
     RETURNING user_id`,
    [dueAt, userId],
  );
  return result.rows.length > 0;
}

export function nextReminderKind(user: Pick<CreatorEmailRecipient, "hasPaymentMethod" | "copied">): "payment" | "badge" | null {
  if (!user.hasPaymentMethod) return "payment";
  return user.copied ? null : "badge";
}

/**
 * One message, one purpose, one button. No code blocks or external assets.
 * Each email carries one small visual for its step: the setup steps, the payment options, or the README badge as
 * visitors will see it. The button does the step the email is about.
 */
export function creatorEmail(user: Pick<CreatorEmailRecipient, "name" | "username">, kind: CreatorEmailKind) {
  const name = shortName(oneLine(user.name)) || user.username || "there";
  const base = appUrl();
  const hasPage = Boolean(user.username);
  const claimPage = { label: "Claim my page", url: `${base}/onboarding` };
  const reminderFooter = "You get this once, because your buymeatokens setup isn't finished. We won't remind you again.";
  const steps: Step[] = [
    { title: "Claim your page", detail: "The name people visit", state: hasPage ? "done" : "now" },
    { title: "Connect payments", detail: PAYMENT_OPTIONS_TEXT, state: hasPage ? "now" : "next" },
    { title: "Add your README badge", detail: "Let visitors find your page", state: "next" },
  ];
  const content = {
    welcome: {
      subject: "Welcome to buymeatokens",
      preheader: hasPage ? "Your page name is claimed. Next, connect a way to get paid."
        : "Claim your page name, connect payments and add your badge.",
      eyebrow: "Welcome",
      heading: "Three steps to your first supporter",
      progress: { done: hasPage ? 1 : 0, of: 3 },
      paragraphs: [
        hasPage ? "Thanks for signing up. Your page name is claimed. Next, connect a payment method so people can support you."
          : "Thanks for signing up. Start with your page name, then connect a payment method so people can support you.",
      ],
      visual: stepList(steps),
      textVisual: steps.map((s, i) => `${i + 1}. ${s.title}${s.state === "done" ? " (done)" : ""}`),
      button: hasPage ? { label: "Connect payments", url: `${base}/dashboard/stripe` } : claimPage,
      footer: "You're receiving this because you just signed up with GitHub.",
    },
    payment: {
      subject: hasPage ? "Your page can't take payments yet" : "Claim your page to start getting support",
      preheader: hasPage ? `Connect ${PAYMENT_OPTIONS_TEXT} and people can support you.`
        : "Pick a page name, then connect a way to get paid.",
      eyebrow: hasPage ? "Step 2 of 3" : "Step 1 of 3",
      heading: hasPage ? "Connect a way to get paid" : "Claim your page",
      progress: { done: hasPage ? 1 : 0, of: 3 },
      paragraphs: [
        hasPage ? "Your page is ready, but nobody can support you until a payment method is connected. Pick one now. You can add more later."
          : "Your account is ready, but it doesn't have a page yet, so nobody can support you. Pick a page name, then connect one of these.",
        `${PAID_TO} 0% platform fee.`,
      ],
      visual: methodList(PAYMENT_OPTIONS),
      textVisual: PAYMENT_OPTIONS.map((m) => `- ${m.name}: ${m.detail}`),
      button: hasPage ? { label: "Connect payments", url: `${base}/dashboard/stripe` } : claimPage,
      footer: reminderFooter,
    },
    badge: {
      subject: "Your README badge is ready to share",
      preheader: "Add one line to your README, and visitors can find your page.",
      eyebrow: "Step 3 of 3",
      heading: "Add your badge to a README",
      progress: { done: 2, of: 3 },
      paragraphs: [
        "Payments are connected, so your page can receive support. Now people need to find it.",
        "Put the badge in a project's README. Anyone who clicks it lands on your page.",
      ],
      visual: readmePreview(),
      textVisual: [],
      button: hasPage ? { label: "Get my README badge", url: `${base}/dashboard#readme-badge` } : claimPage,
      footer: reminderFooter,
    },
  }[kind];
  const text = [`Hi ${name},`, "", content.heading, "", ...content.paragraphs.flatMap((p) => [p, ""]),
    ...(content.textVisual.length ? [...content.textVisual, ""] : []),
    `${content.button.label}: ${content.button.url}`, "", "Stuck on anything? Just reply to this email.", "",
    "Renan", "Founder, buymeatokens", "", content.footer].join("\n");
  const html = renderEmail({ ...content, title: content.subject, greeting: `Hi ${name},` });
  return { subject: content.subject, preheader: content.preheader, text, html };
}

/**
 * Claims this user's slot for `template`, then sends. The claim makes each email go out at most once, even when workers
 * overlap; only an explicit rejection can be claimed again.
 */
export async function deliverOnce(mail: {
  userId: string; template: string; to: string; subject: string; html: string; text: string;
  retryDelay?: number; onClaim?: () => Promise<unknown>;
}): Promise<"sent" | "failed" | "unknown" | "skipped"> {
  const { userId, template, to, subject, html, text } = mail;
  const claim = await query(
    `INSERT INTO creator_email_deliveries (user_id, template, status, attempted_at)
     VALUES (?, ?, 'sending', ?)
     ON CONFLICT (user_id, template) DO UPDATE SET status = 'sending', attempted_at = excluded.attempted_at,
       attempt_count = creator_email_deliveries.attempt_count + 1
     WHERE creator_email_deliveries.status = 'failed' AND creator_email_deliveries.attempt_count < ?
       AND creator_email_deliveries.attempted_at <= ?
     RETURNING user_id`,
    [userId, template, Date.now(), MAX_ATTEMPTS, Date.now() - (mail.retryDelay ?? RETRY_DELAY)],
  );
  if (!claim.rows.length) return "skipped";
  await mail.onClaim?.();
  const outcome = await deliverEmail({ html, text, to, subject, idempotencyKey: `${template}-${userId}` });
  const status = outcome.status === "accepted" ? "sent" : outcome.status === "unknown" ? "unknown" : "failed";
  await query("UPDATE creator_email_deliveries SET status = ?, sent_at = ?, provider_id = ? WHERE user_id = ? AND template = ?",
    [status, status === "sent" ? Date.now() : null, outcome.status === "accepted" ? outcome.id : null, userId, template]);
  return status;
}

async function deliver(user: CreatorEmailRecipient, kind: CreatorEmailKind, test = false): Promise<CreatorEmailResult> {
  const slot = kind === "welcome" ? WELCOME_TEMPLATE : REMINDER_TEMPLATE;
  const { subject, html, text } = creatorEmail(user, kind);
  const status = await deliverOnce({
    userId: user.id,
    // Reminder branches share ONE live slot. A payment reminder can never be followed by a third badge email.
    template: test ? `${slot}-test-${EMAIL_DESIGN}-${kind}` : slot,
    to: test ? testEmailRecipient()! : user.email,
    subject: test ? `[TEST] ${subject}` : subject,
    html,
    text,
    retryDelay: test ? 0 : RETRY_DELAY,
    onClaim: async () => {
      if (!test && kind !== "welcome") await query("UPDATE creator_email_flows SET reminder_kind = ? WHERE user_id = ?", [kind, user.id]);
    },
  });
  if (!test && kind !== "welcome" && status === "sent") {
    await query("UPDATE creator_email_flows SET reminder_completed_at = ? WHERE user_id = ?", [Date.now(), user.id]);
  }
  return status;
}

export async function sendCreatorWelcome(userId: string): Promise<CreatorEmailResult> {
  if (!liveEmailEnabled()) return "test_mode";
  if (!emailConfigured()) return "not_configured";
  const user = await getCreatorEmailRecipient(userId);
  // Backfilled accounts registered days ago; a "you just signed up" welcome would be wrong for them.
  if (!user?.enrolled || user.source !== "signup") return "skipped";
  return deliver(user, "welcome");
}

export async function sendCreatorReminder(userId: string): Promise<CreatorEmailResult> {
  if (!liveEmailEnabled()) return "test_mode";
  if (!emailConfigured()) return "not_configured";
  // Reload current settings at send time, never use the snapshot from registration or a scheduled payload.
  const user = await getCreatorEmailRecipient(userId);
  if (!user?.enrolled || user.reminderDueAt === null || Date.now() < user.reminderDueAt ||
      user.reminderCompletedAt !== null || (user.source !== "backfill" && user.welcomeStatus !== "sent")) return "skipped";
  const kind = nextReminderKind(user);
  if (!kind) {
    await query("UPDATE creator_email_flows SET reminder_completed_at = ? WHERE user_id = ? AND reminder_completed_at IS NULL", [Date.now(), user.id]);
    return "skipped";
  }
  return deliver(user, kind);
}

/** Previews never enroll an existing creator or consume either live email slot. */
export async function sendCreatorEmailTest(userId: string, kind: CreatorEmailKind): Promise<CreatorEmailResult> {
  if (!testEmailRecipient() || !emailConfigured()) return "not_configured";
  const user = await getCreatorEmailRecipient(userId);
  return user ? deliver(user, kind, true) : "skipped";
}

/**
 * Called every minute; recovers missed immediate welcomes and processes reminders due after one hour. No email is started
 * (so none is claimed) after `deadline`; the rest go out on the next tick.
 */
export async function processCreatorEmails(limit = 5, deadline = Infinity) {
  if (!liveEmailEnabled()) return { configured: emailConfigured(), testMode: true, sent: 0 };
  if (!emailConfigured()) return { configured: false, sent: 0 };
  const cap = Number.isFinite(limit) ? Math.min(5, Math.max(1, Math.floor(limit))) : 5;
  const results: Record<string, number> = { sent: 0 };
  const pending = await query(
    `SELECT f.user_id, 'welcome' AS stage, f.registered_at AS due_at FROM creator_email_flows f
     JOIN users u ON u.id = f.user_id AND NULLIF(u.email, '') IS NOT NULL
     LEFT JOIN creator_email_deliveries w ON w.user_id = f.user_id AND w.template = ?
     WHERE f.source = 'signup' AND (w.user_id IS NULL OR (w.status = 'failed' AND w.attempt_count < ? AND w.attempted_at <= ?))
     UNION ALL
     SELECT f.user_id, 'followup' AS stage, f.reminder_due_at AS due_at FROM creator_email_flows f
     JOIN users u ON u.id = f.user_id AND NULLIF(u.email, '') IS NOT NULL
     LEFT JOIN creator_email_deliveries w ON w.user_id = f.user_id AND w.template = ?
     LEFT JOIN creator_email_deliveries r ON r.user_id = f.user_id AND r.template = ?
     WHERE f.reminder_due_at <= ? AND f.reminder_completed_at IS NULL
       AND (w.status = 'sent' OR f.source = 'backfill')
       AND (r.user_id IS NULL OR (r.status = 'failed' AND r.attempt_count < ? AND r.attempted_at <= ?))
     ORDER BY due_at ASC, user_id ASC LIMIT ?`,
    [WELCOME_TEMPLATE, MAX_ATTEMPTS, Date.now() - RETRY_DELAY, WELCOME_TEMPLATE, REMINDER_TEMPLATE,
      Date.now(), MAX_ATTEMPTS, Date.now() - RETRY_DELAY, cap],
  );
  for (let index = 0; index < pending.rows.length && Date.now() < deadline; index++) {
    const row = pending.rows[index];
    const result = await (row.stage === "welcome" ? sendCreatorWelcome(String(row.user_id)) : sendCreatorReminder(String(row.user_id)));
    results[result] = (results[result] ?? 0) + 1;
    if (index + 1 < pending.rows.length) await new Promise((resolve) => setTimeout(resolve, 600));
  }
  return { configured: true, ...results };
}
