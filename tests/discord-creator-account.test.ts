import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite }));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[]) => mocks.db.query(sql.replace("?", "$1"), args),
  };
});

import { POST } from "../src/app/api/discord/creator-account/route";
import { SCHEMA } from "../src/lib/db";

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.query(
    "INSERT INTO users (id, auth_id, login, display_name, created_at) VALUES ($1, $2, $3, $4, $5)",
    ["maker", "github:42", "old-login", "Maker", Date.now()],
  );
});

afterAll(async () => {
  await mocks.db.close();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function request(authorization?: string) {
  return new Request("https://buymeatokens.com/api/discord/creator-account", {
    method: "POST",
    headers: authorization ? { Authorization: authorization } : {},
  });
}

it("recognizes an existing account without a public page, even after a GitHub login change", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ id: 42, login: "new-login" }));
  vi.stubGlobal("fetch", fetcher);

  const res = await POST(request("Bearer test_token"));

  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toEqual({ exists: true });
  expect(fetcher).toHaveBeenCalledWith("https://api.github.com/user", expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer test_token" }),
    redirect: "error",
  }));
});

it("returns only account existence and never creates one", async () => {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ id: 99, login: "old-login" })));

  const responses = await Promise.all([POST(request("Bearer test_token")), POST(request("Bearer test_token"))]);

  for (const res of responses) expect(await res.json()).toEqual({ exists: false });
  const { rows } = await mocks.db.query<{ count: bigint }>("SELECT count(*) FROM users");
  expect(Number(rows[0].count)).toBe(1);
});

it("rejects a missing token and an invalid GitHub token", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", fetcher);

  expect((await POST(request())).status).toBe(401);
  expect(fetcher).not.toHaveBeenCalled();
  expect((await POST(request("Bearer invalid_token"))).status).toBe(401);
});

it("reports unavailable verification when GitHub cannot confirm the identity", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));

  const res = await POST(request("Bearer test_token"));

  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "Account verification temporarily unavailable" });
});
