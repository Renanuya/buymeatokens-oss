// "Report message" and "Report user" in the community server's Apps menu. The bot registers the two commands
// (src/report-commands.js in buymeatokens-discord-bot); Discord sends them here, to the app's Interactions Endpoint.
//
// The command opens a form with one optional field. Sending it opens a post in the moderators' forum. What was
// reported is saved when the command arrives, because only that request carries the message's text, and the card still
// shows it if the author deletes the message in between. Saved rows are encrypted and good for an hour; the next report
// or the daily cron deletes older ones.

import { after } from "next/server";
import { decrypt, encrypt, randomToken } from "./crypto";
import { num, query } from "./db";
import { discordReportCard, isPrivateChannel, openForumPost, type DiscordReport } from "./discord";
import { reportError } from "./ops";
import { logError } from "./redact";

/** The moderators' forum. Members' messages to the bot arrive there too (src/modmail.js in the bot's repository). */
export const DISCORD_TICKETS_FORUM_ID = "1588914521169203252";

/** The command names, as the bot registers them. */
export const REPORT_MESSAGE = "Report message";
export const REPORT_USER = "Report user";

const USER_COMMAND = 2;
const MESSAGE_COMMAND = 3;
const FORM_PREFIX = "bmt_report:";
const REASON_FIELD = "reason";
const REASON_MAX = 1000;
const TEXT_MAX = 4000;
/** How long someone can take over the form, and how long a report counts toward the limit. */
export const REPORT_TTL_MS = 60 * 60_000;
export const REPORTS_PER_HOUR = 10;
/** A form sent at once can overtake the saving of what it reports. */
const SAVE_WAIT_MS = 1500;
const TIMEOUT_MS = 5000;
const ID_RE = /^\d{15,25}$/;
const TOKEN_RE = /^[\w.-]{20,1000}$/;

type DiscordUser = { id?: string; username?: string };
type DiscordMessage = { content?: string; author?: DiscordUser; channel_id?: string; attachments?: unknown[] };
export type ReportInteraction = {
  type?: number;
  application_id?: string;
  token?: string;
  channel_id?: string;
  channel?: { id?: string };
  data?: {
    type?: number;
    name?: string;
    custom_id?: string;
    target_id?: string;
    resolved?: { users?: Record<string, DiscordUser>; messages?: Record<string, DiscordMessage> };
    components?: { component?: { custom_id?: string; value?: unknown } }[];
  };
};
/** What is saved between the command and the form. */
type Target = Omit<DiscordReport, "reporter" | "reason">;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanName = (name: string) => name.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 40) || "Member";
const isId = (value: unknown): value is string => typeof value === "string" && ID_RE.test(value);

/** What the command was used on, or null when the request isn't one of the two commands. */
function readTarget({ data, channel_id, channel }: ReportInteraction): Target | null {
  const id = data?.target_id;
  if (!isId(id)) return null;
  if (data?.type === USER_COMMAND && data.name === REPORT_USER) {
    const user = data.resolved?.users?.[id];
    return user ? { user: { id, name: String(user.username ?? "") }, message: null } : null;
  }
  if (data?.type === MESSAGE_COMMAND && data.name === REPORT_MESSAGE) {
    const message = data.resolved?.messages?.[id];
    const channelId = message?.channel_id ?? channel_id ?? channel?.id;
    if (!isId(message?.author?.id) || !isId(channelId)) return null;
    return {
      user: { id: message.author.id, name: String(message.author.username ?? "") },
      message: { id, channelId, text: String(message.content ?? "").slice(0, TEXT_MAX), attachments: message.attachments?.length ?? 0 },
    };
  }
  return null;
}

/** Called on every report and by the daily cron, for when nobody reports anything again. */
export async function pruneDiscordReports(now = Date.now()): Promise<void> {
  await query("DELETE FROM discord_reports WHERE created_at < ?", [now - REPORT_TTL_MS]);
}

async function saveTarget(id: string, reporter: string, target: Target, now: number): Promise<void> {
  try {
    await pruneDiscordReports(now);
    await query("INSERT INTO discord_reports (id, reporter, target, created_at) VALUES (?, ?, ?, ?)", [
      id,
      reporter,
      encrypt(JSON.stringify(target)),
      now,
    ]);
  } catch (error) {
    logError("[discord reports] not saved:", error);
  }
}

/** Takes what was reported, once. A second submit of the same form finds nothing. */
async function takeTarget(id: string, reporter: string, now: number): Promise<Target | null> {
  const { rows } = await query(
    `UPDATE discord_reports SET sent_at = ? WHERE id = ? AND reporter = ? AND sent_at IS NULL AND created_at >= ? RETURNING target`,
    [now, id, reporter, now - REPORT_TTL_MS],
  );
  return rows[0] ? (JSON.parse(decrypt(String(rows[0].target))) as Target) : null;
}

const SENT = "Thanks, your report has been sent to the moderators.";
const FAILED = "Your report could not be sent. Please try again, or send the bot a direct message.";
const EXPIRED = "This form has expired. Please report it again.";
const TOO_MANY = "You have sent many reports in the last hour. Please send the bot a direct message instead.";

async function sendReport(id: string, reporter: string, reason: string, guildId: string, now: number): Promise<string> {
  try {
    const sent = (await query("SELECT COUNT(*) AS n FROM discord_reports WHERE reporter = ? AND sent_at >= ?", [reporter, now - REPORT_TTL_MS])).rows[0];
    if ((num(sent?.n) ?? 0) >= REPORTS_PER_HOUR) return TOO_MANY;
    let target = await takeTarget(id, reporter, now);
    if (!target) {
      await sleep(SAVE_WAIT_MS);
      target = await takeTarget(id, reporter, now);
    }
    if (!target) return EXPIRED;
    // A report names people, so it never goes where members could read it.
    if (!(await isPrivateChannel(DISCORD_TICKETS_FORUM_ID, guildId))) throw new Error("The tickets forum isn't private, or the bot can't see it");
    // The name is not at the end: the bot finds a member's own conversation by the id at the end of a title.
    const title = `${cleanName(target.user.name)}: ${target.message ? "reported message" : "reported user"}`;
    const outcome = await openForumPost(DISCORD_TICKETS_FORUM_ID, title, discordReportCard({ ...target, reporter, reason }, guildId));
    if (outcome.status === "sent") return SENT;
    await reportError("[discord reports]", `not posted: ${outcome.status}`);
  } catch (error) {
    await reportError("[discord reports]", error);
  }
  return FAILED;
}

/** Replaces "is thinking…" in the private reply with the outcome. */
async function answer(applicationId: string, token: string, content: string): Promise<void> {
  try {
    const res = await fetch(`https://discord.com/api/v10/webhooks/${applicationId}/${token}/messages/@original`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Discord reply returned HTTP ${res.status}`);
  } catch (error) {
    logError("[discord reports] reply not updated:", error);
  }
}

/**
 * The answer to a report command or its form, or null for any other interaction. The caller has checked the signature
 * and the server. Like the role button, this answers before it talks to the database or Discord.
 */
export function handleReport(event: ReportInteraction, reporter: string, guildId: string, now: number): object | null {
  if (event.type === 2) {
    const target = readTarget(event);
    if (!target) return null;
    const id = randomToken(12);
    after(() => saveTarget(id, reporter, target, now));
    return {
      type: 9,
      data: {
        custom_id: `${FORM_PREFIX}${id}`,
        title: target.message ? REPORT_MESSAGE : REPORT_USER,
        components: [
          {
            type: 18,
            label: "What is wrong? (optional)",
            description: "Only the moderators see your report.",
            component: { type: 4, custom_id: REASON_FIELD, style: 2, max_length: REASON_MAX, required: false },
          },
        ],
      },
    };
  }

  const form = event.data?.custom_id;
  const { application_id: applicationId, token } = event;
  if (event.type !== 5 || !form?.startsWith(FORM_PREFIX) || !isId(applicationId) || !token || !TOKEN_RE.test(token)) return null;
  const field = event.data?.components?.find((c) => c.component?.custom_id === REASON_FIELD)?.component?.value;
  const reason = typeof field === "string" ? field.slice(0, REASON_MAX) : "";
  after(async () => answer(applicationId, token, await sendReport(form.slice(FORM_PREFIX.length), reporter, reason, guildId, now)));
  return { type: 5, data: { flags: 64 } };
}
