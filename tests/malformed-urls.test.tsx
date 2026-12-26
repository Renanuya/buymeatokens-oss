import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Bots send addresses no link of ours makes. A value that means nothing must act like a missing one, never fail the page.

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite }));

vi.mock("../src/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/db")>()),
  query: async (sql: string, args: unknown[] = []) => {
    let index = 0;
    const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
    return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
  },
}));
vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));

import CreatorPage from "../src/app/[username]/page";
import ThanksPage from "../src/app/[username]/thanks/page";
import { GET as avatar } from "../src/app/api/avatar/[id]/route";
import LoginPage from "../src/app/login/page";
import { SCHEMA } from "../src/lib/db";

type Query = Record<string, string | string[]>;
const params = Promise.resolve({ username: "ada" });
const login = async (query: Query) => renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(query) }));
const creator = async (query: Query) => renderToStaticMarkup(await CreatorPage({ params, searchParams: Promise.resolve(query) }));
const thanks = async (query: Query) => renderToStaticMarkup(await ThanksPage({ params, searchParams: Promise.resolve(query) }));

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await mocks.db.exec("INSERT INTO users (id, auth_id, login, username, display_name, created_at) VALUES ('ada', 'github:1', 'ada', 'ada', 'Ada', 1)");
});
afterAll(async () => {
  await mocks.db.close();
});

describe("a malformed address", () => {
  // Names every JavaScript object inherits, so a plain lookup in a list of messages finds something that isn't text.
  it.each(["__proto__", "constructor", "toString"])("shows no message for the error code %s", async (error) => {
    for (const page of [login, creator]) {
      expect(await page({ error })).not.toContain('role="alert"');
      expect(await page({ error: [error, "x"] })).not.toContain('role="alert"');
    }
  });

  it("still shows the messages for real error codes", async () => {
    expect(await login({ error: "oauth" })).toContain("GitHub login didn&#x27;t go through.");
    expect(await creator({ error: "checkout" })).toContain("We couldn&#x27;t open checkout.");
  });

  it("finds no payment for a session id Postgres can't store", async () => {
    const missing = await thanks({});
    expect(missing).toContain("find a completed payment for this visit.");
    expect(await thanks({ session_id: "cs_test_\0" })).toBe(missing);
    expect(await thanks({ session_id: ["\0", "cs_test_1"] })).toBe(missing);
  });

  it("finds no photo for an id Postgres can't store", async () => {
    const res = await avatar(new Request("http://localhost/x"), { params: Promise.resolve({ id: "\0" }) });
    expect(res.status).toBe(404);
  });
});
