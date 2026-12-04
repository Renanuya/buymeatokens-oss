// Discord roles for the community server: the Contributor role for anyone with a merged pull request on the source
// repo, and the Creator role for anyone with a buymeatokens account.
//
// The bot has no gateway connection. Discord posts every button click to /api/discord/interactions, which answers with
// a private link to /api/discord/verify. That sends the person through GitHub with the site's own OAuth app; GitHub
// returns to the login callback, which hands Discord states to finishDiscordVerification. The person lands on
// /discord/roles with the outcome.
//
// Nothing is stored: the Discord member travels in a signed ticket, the browser holds a PKCE verifier in a cookie,
// and the role is granted with one idempotent request.

import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { appUrl, githubConfigured, isProduction, SOURCE_REPO } from "./config";
import { safeEqual, sign } from "./crypto";
import { query } from "./db";
import { logError } from "./redact";
import { reportError } from "./ops";

export const DISCORD_GUILD_ID = "1575540719676817499";
/** The channel with the role message and its two buttons. */
export const DISCORD_ROLE_CHANNEL_ID = "1578252118987382865";
export const DISCORD_ROLE_CHANNEL_URL = `https://discord.com/channels/${DISCORD_GUILD_ID}/${DISCORD_ROLE_CHANNEL_ID}`;

export type RoleFlow = "contributor" | "creator";

/** Each button on the role message, and the role it grants. The custom IDs are on the posted message: keep them. */
const FLOWS: Record<RoleFlow, { button: string; role: string }> = {
  contributor: { button: "bmt_verify", role: "1575546392821112872" },
  creator: { button: "bmt_verify_creator", role: "1575546296834724090" },
};

/** Where a verification ends. Each one is a state of /discord/roles. */
export type RoleResult =
  | "creator"
  | "contributor"
  | "no-account"
  | "no-pull-request"
  | "canceled"
  | "expired"
  | "unavailable"
  | "failed";

/** A ticket or state is good for ten minutes, long enough to sign in to GitHub. */
export const VERIFY_TTL_MS = 10 * 60_000;
/** Discord rejects a request whose timestamp is older than this, and so do we. */
const SIGNATURE_WINDOW_SEC = 5 * 60;
const MAX_BODY_BYTES = 64 * 1024;
const TIMEOUT_MS = 5000;
/** GitHub returns to the login callback; a state with this prefix belongs to Discord verification instead. */
const STATE_PREFIX = "discord.";
export const CALLBACK_PATH = "/api/auth/github/callback";

/** The bot token and the app's public key, on top of GitHub login. Without them the buttons say "unavailable". */
export function discordRolesConfigured(): boolean {
  return Boolean(process.env.DISCORD_BOT_TOKEN && discordPublicKey() && githubConfigured());
}

function discordPublicKey(): string | null {
  const key = process.env.DISCORD_PUBLIC_KEY?.trim() ?? "";
  return /^[0-9a-f]{64}$/i.test(key) ? key : null;
}

export function resultUrl(result: RoleResult): string {
  return `${appUrl()}/discord/roles?result=${result}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Signed tickets and states. HMAC with the session secret, under a prefix no session cookie can carry.

type Ticket = { kind: "ticket"; user: string; flow: RoleFlow; exp: number };
type State = { kind: "state"; ticket: Ticket; challenge: string; exp: number };

class Expired extends Error {}

function seal(data: Ticket | State): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(`discord-roles:${payload}`)}`;
}

function unseal<T extends Ticket | State>(value: string | null, kind: T["kind"], now = Date.now()): T {
  const [payload, signature, extra] = (value ?? "").split(".");
  if (!payload || !signature || extra !== undefined || !safeEqual(signature, sign(`discord-roles:${payload}`))) {
    throw new Error("Invalid Discord verification token");
  }
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as T;
  if (data.kind !== kind || typeof data.exp !== "number") throw new Error("Invalid Discord verification token");
  if (now >= data.exp) throw new Expired("Discord verification link expired");
  return data;
}

export function isDiscordState(state: string | null): boolean {
  return Boolean(state?.startsWith(STATE_PREFIX));
}

// ---------------------------------------------------------------------------------------------------------------
// The interactions endpoint.

/** Discord signs timestamp + body with Ed25519; anything else, or anything older than five minutes, is refused. */
export function verifyDiscordSignature(
  body: string,
  signature: string | null,
  timestamp: string | null,
  publicKey: string,
  nowSec = Date.now() / 1000,
): boolean {
  if (!signature || !timestamp || !/^[0-9a-f]{128}$/i.test(signature) || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(nowSec - Number(timestamp)) > SIGNATURE_WINDOW_SEC) return false;
  try {
    const key = createPublicKey({ key: Buffer.from(`302a300506032b6570032100${publicKey}`, "hex"), format: "der", type: "spki" });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

type Interaction = {
  type?: number;
  guild_id?: string;
  channel_id?: string;
  channel?: { id?: string };
  member?: { user?: { id?: string } };
  data?: { custom_id?: string };
};

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** POST /api/discord/interactions. Answers without calling anyone, well inside Discord's three seconds. */
export async function handleInteraction(req: Request, now = Date.now()): Promise<Response> {
  const publicKey = discordPublicKey();
  if (!publicKey) return json({ error: "Discord interactions are not configured" }, 503);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);
  const body = await req.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");
  if (!verifyDiscordSignature(body, signature, timestamp, publicKey, now / 1000)) {
    return json({ error: "Invalid request signature" }, 401);
  }

  let event: Interaction;
  try {
    event = JSON.parse(body) as Interaction;
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (event.type === 1) return json({ type: 1 });

  const flow = (Object.keys(FLOWS) as RoleFlow[]).find((key) => FLOWS[key].button === event.data?.custom_id);
  const user = event.member?.user?.id;
  if (
    event.type !== 3 ||
    !flow ||
    event.guild_id !== DISCORD_GUILD_ID ||
    (event.channel?.id ?? event.channel_id) !== DISCORD_ROLE_CHANNEL_ID ||
    !user ||
    !/^\d{15,25}$/.test(user)
  ) {
    return json({ error: "Unknown interaction" }, 400);
  }

  // Ephemeral: only the person who clicked sees the reply and its link.
  if (!discordRolesConfigured()) {
    return json({ type: 4, data: { flags: 64, content: "Verification is temporarily unavailable. Please try again later." } });
  }
  const url = new URL("/api/discord/verify", appUrl());
  url.searchParams.set("ticket", seal({ kind: "ticket", user, flow, exp: now + VERIFY_TTL_MS }));
  return json({
    type: 4,
    data: {
      flags: 64,
      content:
        flow === "creator"
          ? "Sign in with the GitHub account you use on buymeatokens to get the Creator role."
          : "Sign in with GitHub to verify your merged pull request and get the Contributor role.",
      components: [{ type: 1, components: [{ type: 2, style: 5, label: "Verify with GitHub", url: url.href }] }],
    },
  });
}

// ---------------------------------------------------------------------------------------------------------------
// GitHub sign-in.

function nonceCookie(flow: RoleFlow) {
  return `bmt_discord_${flow}`;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("base64url");

/** GET /api/discord/verify?ticket=… Sends the person to GitHub with a PKCE challenge bound to this browser. */
export function startDiscordVerification(req: NextRequest, now = Date.now()): NextResponse {
  if (!discordRolesConfigured()) return NextResponse.redirect(resultUrl("unavailable"));
  let ticket: Ticket;
  try {
    ticket = unseal<Ticket>(req.nextUrl.searchParams.get("ticket"), "ticket", now);
  } catch (error) {
    return NextResponse.redirect(resultUrl(error instanceof Expired ? "expired" : "failed"));
  }

  const verifier = randomBytes(32).toString("base64url");
  const challenge = sha256(verifier);
  const github = new URL("https://github.com/login/oauth/authorize");
  github.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  github.searchParams.set("redirect_uri", `${appUrl()}${CALLBACK_PATH}`);
  // No scope: public profile and public pull requests are all this needs. Someone who already signed in to
  // buymeatokens has authorized the app, so GitHub sends them straight back.
  github.searchParams.set("state", STATE_PREFIX + seal({ kind: "state", ticket, challenge, exp: now + VERIFY_TTL_MS }));
  github.searchParams.set("code_challenge", challenge);
  github.searchParams.set("code_challenge_method", "S256");

  const res = NextResponse.redirect(github);
  // One cookie per role, so starting both verifications side by side doesn't break either.
  res.cookies.set(nonceCookie(ticket.flow), verifier, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: CALLBACK_PATH,
    maxAge: VERIFY_TTL_MS / 1000,
  });
  return res;
}

async function githubApi<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "buymeatokens" },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GitHub ${path.split("?")[0]} returned HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function hasAccount(githubId: number): Promise<boolean> {
  const { rows } = await query("SELECT 1 FROM users WHERE auth_id = ? LIMIT 1", [`github:${githubId}`]);
  return rows.length > 0;
}

async function hasMergedPullRequest(token: string, user: { id: number; login: string }): Promise<boolean> {
  const q = new URLSearchParams({ q: `repo:${SOURCE_REPO} is:pr is:merged author:${user.login}`, per_page: "1" });
  const result = await githubApi<{
    incomplete_results?: boolean;
    items?: { user?: { id?: number }; pull_request?: { merged_at?: string | null } }[];
  }>(`/search/issues?${q}`, token);
  if (result.items?.some((item) => item.user?.id === user.id && item.pull_request?.merged_at)) return true;
  if (result.incomplete_results) throw new Error("GitHub returned incomplete search results");
  return false;
}

async function grantRole(member: string, flow: RoleFlow): Promise<void> {
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${member}/roles/${FLOWS[flow].role}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
        "X-Audit-Log-Reason": flow === "creator" ? "Verified buymeatokens account" : "Verified merged pull request",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!res.ok) {
    const error = (await res.json().catch(() => null)) as { code?: unknown } | null;
    const code = Number.isInteger(error?.code) ? ` (code ${error!.code})` : "";
    throw new Error(`Discord role grant returned HTTP ${res.status}${code}`);
  }
}

/** The login callback, for a state where isDiscordState is true. Grants the role, then shows the outcome. */
export async function finishDiscordVerification(req: NextRequest, now = Date.now()): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  let state: State;
  try {
    state = unseal<State>((params.get("state") ?? "").slice(STATE_PREFIX.length), "state", now);
  } catch (error) {
    if (!(error instanceof Expired)) logError("[discord roles]", error);
    return NextResponse.redirect(resultUrl(error instanceof Expired ? "expired" : "failed"));
  }

  const { ticket } = state;
  const cookie = nonceCookie(ticket.flow);
  const done = (result: RoleResult) => {
    const res = NextResponse.redirect(resultUrl(result));
    res.cookies.set(cookie, "", { httpOnly: true, secure: isProduction(), sameSite: "lax", path: CALLBACK_PATH, maxAge: 0 });
    return res;
  };

  const verifier = req.cookies.get(cookie)?.value;
  // A different browser than the one that started, or a replayed link.
  if (!verifier || !safeEqual(state.challenge, sha256(verifier))) return done("failed");
  const code = params.get("code");
  if (!code) return done("canceled");
  if (!discordRolesConfigured()) return done("unavailable");

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${appUrl()}${CALLBACK_PATH}`,
        code_verifier: verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const { access_token: token } = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
    // An expired or reused code. Starting again from Discord fixes it.
    if (!token) return done("failed");

    const user = await githubApi<{ id?: unknown; login?: unknown }>("/user", token);
    if (typeof user.id !== "number" || !Number.isSafeInteger(user.id) || typeof user.login !== "string") {
      throw new Error("GitHub returned an invalid user");
    }

    if (ticket.flow === "creator") {
      if (!(await hasAccount(user.id))) return done("no-account");
    } else if (!(await hasMergedPullRequest(token, { id: user.id, login: user.login }))) {
      return done("no-pull-request");
    }
    await grantRole(ticket.user, ticket.flow);
    return done(ticket.flow);
  } catch (error) {
    await reportError("[discord roles]", error);
    return done("failed");
  }
}
