import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: null as unknown as PGlite,
  jar: new Map<string, string>(),
  failWrites: false,
}));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[] = []) => {
      if (mocks.failWrites && sql.includes("INSERT INTO ended_sessions")) throw new Error("database is down");
      let index = 0;
      const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
});
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { name, value: mocks.jar.get(name) } : undefined),
    delete: (name: string) => mocks.jar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import { logout } from "../src/app/actions/auth";
import { SCHEMA, query } from "../src/lib/db";
import { SESSION_COOKIE, endSession, getCurrentUser, pruneEndedSessions, sessionCookie } from "../src/lib/session";

const DAY_MS = 86_400_000;

/** Who a browser holding this cookie is logged in as. */
async function userWith(cookie: string) {
  mocks.jar.set(SESSION_COOKIE, cookie);
  return (await getCurrentUser())?.id ?? null;
}

async function logoutWith(cookie: string) {
  mocks.jar.set(SESSION_COOKIE, cookie);
  await expect(logout()).rejects.toThrow("REDIRECT /");
}

const ended = async () => (await query("SELECT * FROM ended_sessions")).rows;

beforeAll(async () => {
  vi.stubEnv("SESSION_SECRET", "test-session-secret".repeat(2));
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
  await query("INSERT INTO users (id, auth_id, created_at) VALUES ('maker', 'github:1', 1), ('other', 'github:2', 1)");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await mocks.db.close();
});
beforeEach(async () => {
  vi.useRealTimers();
  mocks.jar.clear();
  mocks.failWrites = false;
  await mocks.db.exec("TRUNCATE ended_sessions; TRUNCATE ops_events");
});

/** Two logins at different moments, as on two devices. */
function twoLogins() {
  vi.useFakeTimers({ toFake: ["Date"] });
  const first = sessionCookie("maker").value;
  vi.setSystemTime(Date.now() + 1000);
  return [first, sessionCookie("maker").value] as const;
}

describe("logging out", () => {
  it("stops a copy of the cookie from working", async () => {
    const cookie = sessionCookie("maker").value;
    expect(await userWith(cookie)).toBe("maker");
    await logoutWith(cookie);
    expect(mocks.jar.has(SESSION_COOKIE)).toBe(false);
    expect(await userWith(cookie)).toBeNull();
    // Anything added after the signature is ignored when reading, so it must not bring the session back.
    expect(await userWith(`${cookie}.x`)).toBeNull();
  });

  it("keeps other devices and other people logged in", async () => {
    const [phone, laptop] = twoLogins();
    await logoutWith(phone);
    expect(await userWith(phone)).toBeNull();
    expect(await userWith(laptop)).toBe("maker");
    expect(await userWith(sessionCookie("other").value)).toBe("other");
  });

  it("can happen twice, also at the same moment", async () => {
    const cookie = sessionCookie("maker").value;
    await Promise.all([endSession(cookie), endSession(cookie)]);
    await logoutWith(cookie);
    expect(await ended()).toHaveLength(1);
  });

  it("stores nothing for a missing, broken or forged cookie", async () => {
    const [payload] = sessionCookie("maker").value.split(".");
    for (const token of [undefined, "", "nonsense", `${payload}.forged`]) await endSession(token);
    expect(await ended()).toEqual([]);
  });

  it("still logs this browser out when the database fails, and reports it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.failWrites = true;
    await logoutWith(sessionCookie("maker").value);
    expect(mocks.jar.has(SESSION_COOKIE)).toBe(false);
    expect((await query("SELECT tag FROM ops_events")).rows).toEqual([{ tag: "[logout]" }]);
  });

  it("stores neither the cookie nor the account", async () => {
    const cookie = sessionCookie("maker").value;
    await endSession(cookie);
    const stored = JSON.stringify(await ended());
    expect(stored).not.toContain("maker");
    for (const part of cookie.split(".")) expect(stored).not.toContain(part);
  });
});

it("forgets a logged-out session only once its cookie has expired", async () => {
  const cookie = sessionCookie("maker").value;
  await endSession(cookie);
  await pruneEndedSessions(Date.now() + 29 * DAY_MS);
  expect(await userWith(cookie)).toBeNull();
  await pruneEndedSessions(Date.now() + 31 * DAY_MS);
  expect(await ended()).toEqual([]);
});
