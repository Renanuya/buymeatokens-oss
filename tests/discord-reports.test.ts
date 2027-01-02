import { generateKeyPairSync, randomBytes, sign as edSign } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, reportError: vi.fn(), after: [] as (() => unknown)[] }));

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => mocks.after.push(task),
}));
vi.mock("../src/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/db")>()),
  query: async (sql: string, args: unknown[]) => {
    let n = 0;
    const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++n}`), args);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
}));
vi.mock("../src/lib/ops", () => ({ reportError: mocks.reportError }));

import { SCHEMA } from "../src/lib/db";
import { DISCORD_TICKETS_FORUM_ID, pruneDiscordReports, REPORT_TTL_MS, REPORTS_PER_HOUR } from "../src/lib/discord-reports";
import { DISCORD_GUILD_ID, handleInteraction } from "../src/lib/discord-roles";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const REPORTER = "111111111111111111";
const AUTHOR = "222222222222222222";
const CHANNEL = "333333333333333333";
const MESSAGE = "444444444444444444";
const TEXT = "FREE TOKENS @everyone https://scam.example/now";
let now = Date.now();
let posts: { url: string; body: { name: string; message: Record<string, unknown> } }[];
let edits: string[];
let postStatus: number;
let everyoneDenied: string;

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
afterAll(() => mocks.db.close());

beforeEach(async () => {
  vi.stubEnv("ENCRYPTION_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("DISCORD_BOT_TOKEN", "test-bot-token");
  vi.stubEnv("DISCORD_PUBLIC_KEY", publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex"));
  mocks.reportError.mockReset();
  mocks.after.length = 0;
  await mocks.db.query("DELETE FROM discord_reports");
  now = Date.now();
  posts = [];
  edits = [];
  postStatus = 200;
  everyoneDenied = "1024";
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!init.body) return Response.json({ permission_overwrites: [{ id: DISCORD_GUILD_ID, deny: everyoneDenied }] });
    const body = JSON.parse(String(init.body));
    if (init.method === "PATCH") edits.push(body.content);
    else posts.push({ url, body });
    return Response.json({}, { status: init.method === "PATCH" ? 200 : postStatus });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function runAfter() {
  while (mocks.after.length) await mocks.after.shift()!();
}

async function send(event: Record<string, unknown>) {
  const body = JSON.stringify({
    application_id: "555555555555555555",
    token: "x".repeat(200),
    guild_id: DISCORD_GUILD_ID,
    channel_id: CHANNEL,
    member: { user: { id: REPORTER, username: "ada" } },
    ...event,
  });
  const stamp = Math.floor(now / 1000).toString();
  const res = await handleInteraction(
    new Request("https://buymeatokens.com/api/discord/interactions", {
      method: "POST",
      headers: { "x-signature-timestamp": stamp, "x-signature-ed25519": edSign(null, Buffer.from(stamp + body), privateKey).toString("hex") },
      body,
    }),
    now,
  );
  return { status: res.status, json: await res.json() };
}

const author = { id: AUTHOR, username: "sam" };
const messageCommand = {
  type: 2,
  data: {
    type: 3,
    name: "Report message",
    target_id: MESSAGE,
    resolved: { messages: { [MESSAGE]: { content: TEXT, author, channel_id: CHANNEL, attachments: [{}] } } },
  },
};
const userCommand = { type: 2, data: { type: 2, name: "Report user", target_id: AUTHOR, resolved: { users: { [AUTHOR]: author } } } };
const submit = (customId: string, value = "", extra = {}) =>
  send({ type: 5, data: { custom_id: customId, components: [{ type: 18, component: { type: 4, custom_id: "reason", value } }] }, ...extra });

async function openForm(command: Record<string, unknown> = messageCommand) {
  const { json } = await send(command);
  expect(json.type).toBe(9);
  await runAfter();
  return json.data.custom_id as string;
}

it("posts a reported message with its text and the reason, and thanks the reporter privately", async () => {
  const form = await openForm();
  expect((await mocks.db.query("SELECT target FROM discord_reports")).rows[0]).not.toMatchObject({ target: expect.stringContaining("FREE") });
  const { json } = await submit(form, "This is a **scam**");
  expect(json).toEqual({ type: 5, data: { flags: 64 } });
  await runAfter();

  expect(posts).toHaveLength(1);
  expect(posts[0].url).toContain(`/channels/${DISCORD_TICKETS_FORUM_ID}/threads`);
  expect(posts[0].body.message.allowed_mentions).toEqual({ parse: [] });
  expect(posts[0].body.name).toBe("sam: reported message");
  const card = JSON.stringify(posts[0].body);
  for (const part of ["Reported message", `<@${AUTHOR}> (sam)`, `<#${CHANNEL}>`, `<@${REPORTER}>`, "FREE TOKENS", "1 attachment", `/${CHANNEL}/${MESSAGE}`]) {
    expect(card).toContain(part);
  }
  expect(card).not.toContain("@everyone");
  expect(card).not.toContain("https://scam.example");
  expect(card).not.toContain("**scam**");
  expect(edits).toEqual([expect.stringContaining("has been sent")]);
});

it("posts a reported user without a message or a reason", async () => {
  await submit(await openForm(userCommand));
  await runAfter();
  const card = JSON.stringify(posts[0].body);
  expect(card).toContain("Reported user");
  expect(card).toContain("none given");
  expect(card).not.toContain("Open the message");
});

it("sends a form once, and only for the member who opened it", async () => {
  const form = await openForm();
  await submit(form, "", { member: { user: { id: "666666666666666666", username: "eve" } } });
  await runAfter();
  expect(posts).toHaveLength(0);
  await submit(form);
  await submit(form);
  await runAfter();
  expect(posts).toHaveLength(1);
  expect(edits.filter((text) => text.includes("expired"))).toHaveLength(2);
}, 10_000);

it("stops a member who reports too much", async () => {
  for (let i = 0; i < REPORTS_PER_HOUR + 1; i++) {
    await submit(await openForm());
    await runAfter();
  }
  expect(posts).toHaveLength(REPORTS_PER_HOUR);
  expect(edits.at(-1)).toContain("many reports");
});

it("tells the reporter and the operator when Discord refuses the card", async () => {
  postStatus = 403;
  await submit(await openForm());
  await runAfter();
  expect(edits).toEqual([expect.stringContaining("could not be sent")]);
  expect(mocks.reportError).toHaveBeenCalledWith("[discord reports]", "not posted: gone");
});

it("sends nothing while the forum is open to everyone", async () => {
  everyoneDenied = "0";
  await submit(await openForm());
  await runAfter();
  expect(posts).toHaveLength(0);
  expect(edits).toEqual([expect.stringContaining("could not be sent")]);
});

it("refuses other servers and unknown commands", async () => {
  expect((await send({ ...messageCommand, guild_id: "777777777777777777" })).status).toBe(400);
  expect((await send({ type: 2, data: { ...messageCommand.data, name: "Something else" } })).status).toBe(400);
  expect((await submit("other_form")).status).toBe(400);
  expect(mocks.after).toHaveLength(0);
});

it("deletes what was reported after an hour", async () => {
  await openForm();
  await pruneDiscordReports(now + REPORT_TTL_MS);
  expect((await mocks.db.query("SELECT 1 FROM discord_reports")).rows).toHaveLength(1);
  await pruneDiscordReports(now + REPORT_TTL_MS + 1);
  expect((await mocks.db.query("SELECT 1 FROM discord_reports")).rows).toHaveLength(0);
});
