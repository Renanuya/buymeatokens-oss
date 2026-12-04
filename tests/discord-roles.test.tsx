import { generateKeyPairSync, sign as edSign } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: null as unknown as PGlite,
  reportError: vi.fn(),
  upsertAuthUser: vi.fn(),
}));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return { ...original, query: async (sql: string, args: unknown[]) => mocks.db.query(sql.replace("?", "$1"), args) };
});
vi.mock("../src/lib/ops", () => ({ reportError: mocks.reportError }));
vi.mock("../src/lib/users", () => ({ upsertAuthUser: mocks.upsertAuthUser }));

import { POST as interactions } from "../src/app/api/discord/interactions/route";
import { GET as start } from "../src/app/api/discord/verify/route";
import { GET as callback } from "../src/app/api/auth/github/callback/route";
import DiscordRolesPage from "../src/app/discord/roles/page";
import { SCHEMA } from "../src/lib/db";
import { DISCORD_GUILD_ID, DISCORD_ROLE_CHANNEL_ID, VERIFY_TTL_MS } from "../src/lib/discord-roles";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PUBLIC_KEY = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const MEMBER = "111111111111111111";
const ROLES = { contributor: "1575546392821112872", creator: "1575546296834724090" };
const BUTTONS = { contributor: "bmt_verify", creator: "bmt_verify_creator" } as const;
type Flow = keyof typeof BUTTONS;

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.query(
    "INSERT INTO users (id, auth_id, login, display_name, created_at) VALUES ($1, $2, $3, $4, $5)",
    ["maker", "github:42", "maker", "Maker", Date.now()],
  );
});

afterAll(async () => {
  await mocks.db.close();
});

beforeEach(() => {
  vi.stubEnv("APP_URL", "https://buymeatokens.com");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-that-is-long-enough");
  vi.stubEnv("GITHUB_CLIENT_ID", "test-client");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "test-secret");
  vi.stubEnv("DISCORD_BOT_TOKEN", "test-bot-token");
  vi.stubEnv("DISCORD_PUBLIC_KEY", PUBLIC_KEY);
  mocks.reportError.mockReset();
  mocks.upsertAuthUser.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function signed(body: string, stamp = Math.floor(Date.now() / 1000).toString()) {
  return new Request("https://buymeatokens.com/api/discord/interactions", {
    method: "POST",
    headers: {
      "x-signature-timestamp": stamp,
      "x-signature-ed25519": edSign(null, Buffer.from(stamp + body), privateKey).toString("hex"),
    },
    body,
  });
}

function click(customId: string, overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    type: 3,
    guild_id: DISCORD_GUILD_ID,
    channel_id: DISCORD_ROLE_CHANNEL_ID,
    member: { user: { id: MEMBER } },
    data: { custom_id: customId },
    ...overrides,
  });
}

/** Click the button in Discord, follow the private link, and return GitHub's way back plus the browser cookie. */
async function verifyButton(flow: Flow) {
  const reply = await (await interactions(signed(click(BUTTONS[flow])))).json();
  expect(reply.type).toBe(4);
  expect(reply.data.flags).toBe(64);
  const link = new URL(reply.data.components[0].components[0].url);
  expect(link.origin + link.pathname).toBe("https://buymeatokens.com/api/discord/verify");

  const redirect = start(new NextRequest(link));
  expect(redirect.status).toBe(307);
  const github = new URL(redirect.headers.get("location")!);
  const cookie = redirect.cookies.get(`bmt_discord_${flow}`)!;
  return { github, cookie: `${cookie.name}=${cookie.value}`, state: github.searchParams.get("state")! };
}

function back(state: string, cookie: string, query = "code=test-code") {
  return callback(
    new NextRequest(`https://buymeatokens.com/api/auth/github/callback?${query}&state=${encodeURIComponent(state)}`, {
      headers: { cookie },
    }),
  );
}

function result(res: Response) {
  const location = new URL(res.headers.get("location")!);
  expect(location.origin + location.pathname).toBe("https://buymeatokens.com/discord/roles");
  return location.searchParams.get("result");
}

/** GitHub and Discord, with the user and pull requests each test needs. Records every role grant. */
function mockApis({
  githubId = 42,
  merged = true,
  author = 42,
  grant = () => new Response(null, { status: 204 }),
}: { githubId?: number; merged?: boolean; author?: number; grant?: () => Response } = {}) {
  const grants: string[] = [];
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const href = String(url);
      calls.push(href);
      if (href === "https://github.com/login/oauth/access_token") {
        const body = JSON.parse(String(init?.body));
        expect(body.redirect_uri).toBe("https://buymeatokens.com/api/auth/github/callback");
        expect(body.code_verifier).toMatch(/^[\w-]{43}$/);
        return Response.json({ access_token: "gho_test" });
      }
      if (href === "https://api.github.com/user") return Response.json({ id: githubId, login: "maker" });
      if (href.startsWith("https://api.github.com/search/issues?")) {
        expect(new URL(href).searchParams.get("q")).toBe("repo:Renanuya/buymeatokens-oss is:pr is:merged author:maker");
        return Response.json({
          incomplete_results: false,
          items: merged ? [{ user: { id: author }, pull_request: { merged_at: "2026-12-01T00:00:00Z" } }] : [],
        });
      }
      if (href.startsWith("https://discord.com/api/v10/guilds/") && init?.method === "PUT") {
        expect((init.headers as Record<string, string>).Authorization).toBe("Bot test-bot-token");
        grants.push(href);
        return grant();
      }
      throw new Error(`Unexpected request: ${href}`);
    }),
  );
  return { grants, calls };
}

const grantUrl = (flow: Flow) =>
  `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${MEMBER}/roles/${ROLES[flow]}`;

describe("the interactions endpoint", () => {
  it("answers Discord's ping and refuses anything not signed by Discord", async () => {
    expect(await (await interactions(signed(JSON.stringify({ type: 1 })))).json()).toEqual({ type: 1 });

    const forged = signed(JSON.stringify({ type: 1 }));
    const tampered = new Request(forged.url, { method: "POST", headers: forged.headers, body: JSON.stringify({ type: 2 }) });
    expect((await interactions(tampered)).status).toBe(401);
    expect((await interactions(new Request(forged.url, { method: "POST", body: "{}" }))).status).toBe(401);

    const stale = Math.floor(Date.now() / 1000 - 301).toString();
    expect((await interactions(signed(JSON.stringify({ type: 1 }), stale))).status).toBe(401);
  });

  it("refuses requests while the app's public key is missing, and oversized bodies", async () => {
    const body = JSON.stringify({ type: 1, pad: "x".repeat(70_000) });
    expect((await interactions(signed(body))).status).toBe(413);
    vi.stubEnv("DISCORD_PUBLIC_KEY", "");
    expect((await interactions(signed(JSON.stringify({ type: 1 })))).status).toBe(503);
  });

  it("only answers the role message's buttons in our server", async () => {
    for (const body of [
      click("something_else"),
      click(BUTTONS.creator, { guild_id: "999999999999999999" }),
      click(BUTTONS.creator, { channel_id: "999999999999999999" }),
      click(BUTTONS.creator, { member: undefined }),
      JSON.stringify({ type: 2, guild_id: DISCORD_GUILD_ID, data: { name: "role" } }),
    ]) {
      expect((await interactions(signed(body))).status).toBe(400);
    }
  });

  it("says verification is unavailable when the bot token is missing, without a link", async () => {
    vi.stubEnv("DISCORD_BOT_TOKEN", "");
    const reply = await (await interactions(signed(click(BUTTONS.creator)))).json();
    expect(reply).toEqual({ type: 4, data: { flags: 64, content: expect.stringMatching(/temporarily unavailable/) } });
  });

  it("sends the person to GitHub with the site's app, the login callback, PKCE and no scope", async () => {
    const { github, cookie, state } = await verifyButton("creator");
    expect(github.origin + github.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(github.searchParams.get("client_id")).toBe("test-client");
    expect(github.searchParams.get("redirect_uri")).toBe("https://buymeatokens.com/api/auth/github/callback");
    expect(github.searchParams.get("code_challenge_method")).toBe("S256");
    expect(github.searchParams.get("code_challenge")).toMatch(/^[\w-]{43}$/);
    expect(github.searchParams.has("scope")).toBe(false);
    expect(state.startsWith("discord.")).toBe(true);
    expect(cookie).toMatch(/^bmt_discord_creator=[\w-]{43}$/);
  });
});

describe("verification", () => {
  it("grants the Creator role to someone with a buymeatokens account, and never logs them in", async () => {
    const { grants } = mockApis();
    const flow = await verifyButton("creator");
    const res = await back(flow.state, flow.cookie);
    expect(result(res)).toBe("creator");
    expect(grants).toEqual([grantUrl("creator")]);
    expect(res.cookies.get("bmt_discord_creator")?.value).toBe("");
    expect(res.cookies.get("bmt_session")).toBeUndefined();
    expect(mocks.upsertAuthUser).not.toHaveBeenCalled();
  });

  it("doesn't grant the Creator role to a GitHub account without a page", async () => {
    const { grants } = mockApis({ githubId: 7, author: 7 });
    const flow = await verifyButton("creator");
    expect(result(await back(flow.state, flow.cookie))).toBe("no-account");
    expect(grants).toEqual([]);
  });

  it("grants the Contributor role only for a merged pull request by the same GitHub user", async () => {
    const merged = mockApis();
    const flow = await verifyButton("contributor");
    expect(result(await back(flow.state, flow.cookie))).toBe("contributor");
    expect(merged.grants).toEqual([grantUrl("contributor")]);

    const none = mockApis({ merged: false });
    const again = await verifyButton("contributor");
    expect(result(await back(again.state, again.cookie))).toBe("no-pull-request");
    expect(none.grants).toEqual([]);

    // The search matched the login, but the pull request belongs to another account (a renamed or reused login).
    const someoneElse = mockApis({ author: 99 });
    const third = await verifyButton("contributor");
    expect(result(await back(third.state, third.cookie))).toBe("no-pull-request");
    expect(someoneElse.grants).toEqual([]);
  });

  it("runs both verifications side by side in one browser", async () => {
    const { grants } = mockApis();
    const [contributor, creator] = await Promise.all([verifyButton("contributor"), verifyButton("creator")]);
    const cookie = `${contributor.cookie}; ${creator.cookie}`;
    const results = await Promise.all([back(contributor.state, cookie), back(creator.state, cookie)]);
    expect(results.map(result)).toEqual(["contributor", "creator"]);
    expect(grants.sort()).toEqual([grantUrl("contributor"), grantUrl("creator")].sort());
  });

  it("refuses a state from another browser, a replay and a forged state without asking GitHub", async () => {
    const { calls, grants } = mockApis();
    const flow = await verifyButton("creator");
    expect(result(await back(flow.state, "bmt_discord_creator=someone-elses-verifier"))).toBe("failed");
    expect(result(await back(flow.state, ""))).toBe("failed");

    const [payload, signature] = flow.state.slice("discord.".length).split(".");
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    data.ticket.user = "222222222222222222";
    const forged = `discord.${Buffer.from(JSON.stringify(data)).toString("base64url")}.${signature}`;
    expect(result(await back(forged, flow.cookie))).toBe("failed");
    expect(calls).toEqual([]);
    expect(grants).toEqual([]);
  });

  it("shows canceled when the person declines on GitHub, and clears the cookie", async () => {
    const { calls } = mockApis();
    const flow = await verifyButton("contributor");
    const res = await back(flow.state, flow.cookie, "error=access_denied");
    expect(result(res)).toBe("canceled");
    expect(res.cookies.get("bmt_discord_contributor")?.value).toBe("");
    expect(calls).toEqual([]);
  });

  it("says a link has expired after ten minutes, at either end", async () => {
    mockApis();
    const flow = await verifyButton("creator");
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + VERIFY_TTL_MS + 1);
    expect(result(await back(flow.state, flow.cookie))).toBe("expired");

    vi.spyOn(Date, "now").mockReturnValue(now);
    const reply = await (await interactions(signed(click(BUTTONS.creator)))).json();
    const link = reply.data.components[0].components[0].url;
    vi.spyOn(Date, "now").mockReturnValue(now + VERIFY_TTL_MS + 1);
    expect(result(start(new NextRequest(link)))).toBe("expired");
    expect(result(start(new NextRequest("https://buymeatokens.com/api/discord/verify?ticket=nope.nope")))).toBe("failed");
  });

  it("reports a failed role grant to the operator and shows failed", async () => {
    const { grants } = mockApis({ grant: () => Response.json({ code: 50013 }, { status: 403 }) });
    const flow = await verifyButton("creator");
    expect(result(await back(flow.state, flow.cookie))).toBe("failed");
    expect(grants).toHaveLength(1);
    expect(mocks.reportError).toHaveBeenCalledWith("[discord roles]", expect.objectContaining({ message: expect.stringMatching(/HTTP 403 \(code 50013\)/) }));
  });

  it("is unavailable until the bot is configured", async () => {
    vi.stubEnv("DISCORD_BOT_TOKEN", "");
    expect(result(start(new NextRequest("https://buymeatokens.com/api/discord/verify?ticket=x")))).toBe("unavailable");
  });
});

describe("the result page", () => {
  async function page(result?: string) {
    return renderToStaticMarkup(await DiscordRolesPage({ searchParams: Promise.resolve(result ? { result } : {}) }));
  }

  it("shows each outcome with a way back to the role channel", async () => {
    const channel = `https://discord.com/channels/${DISCORD_GUILD_ID}/${DISCORD_ROLE_CHANNEL_ID}`;
    expect(await page("creator")).toContain("Creator role granted");
    expect(await page("contributor")).toContain("Contributor role granted");
    expect(await page("no-account")).toContain('href="/api/auth/github"');
    expect(await page("no-pull-request")).toContain("https://github.com/Renanuya/buymeatokens-oss/contribute");
    for (const result of ["creator", "canceled", "expired", "failed"]) expect(await page(result)).toContain(channel);
  });

  it("falls back to the start for no or unknown outcomes", async () => {
    for (const result of [undefined, "start", "toString", "__proto__", "<script>"]) {
      const html = await page(result);
      expect(html).toContain("Verify your Discord role");
      expect(html).not.toContain("<script>");
    }
  });
});
