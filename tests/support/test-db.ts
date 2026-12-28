// The database behind tests that mock src/lib/db. In-memory PGlite by default. With TEST_POSTGRES_URL set
// (`npm run test:postgres`), a real Postgres through the app's own `query` instead: PGlite has a single connection, so
// two statements never overlap there, and the `postgres` driver isn't used at all.
//
//   vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));
//   const db = await openTestDb();   // in beforeAll; then db.exec(SCHEMA), and db.close() in afterAll

import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";

type DbModule = typeof import("../../src/lib/db");
export type TestDb = {
  /** Runs a script of several statements. */
  exec: (sql: string) => Promise<unknown>;
  close: () => Promise<void>;
};

let lite: PGlite | null = null;

/** src/lib/db as it is, except that `query` goes to PGlite unless the tests run on a real Postgres. */
export function mockDb(original: DbModule): DbModule {
  if (process.env.TEST_POSTGRES_URL) return original;
  return {
    ...original,
    query: async (sql, args = []) => {
      let index = 0;
      const result = await lite!.query<Record<string, unknown>>(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
}

/** An empty database for this test file, gone after close(). */
export async function openTestDb(): Promise<TestDb> {
  const server = process.env.TEST_POSTGRES_URL;
  if (!server) {
    const db = new PGlite();
    lite = db;
    return { exec: (sql) => db.exec(sql), close: () => db.close() };
  }

  const url = new URL(server);
  // It creates databases and removes them again, so never anywhere but on this machine.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("TEST_POSTGRES_URL must point at a Postgres on this machine.");
  }
  const name = `bmt_test_${randomBytes(8).toString("hex")}`;
  const admin = postgres(server, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  url.pathname = `/${name}`;
  // Read by the app's `query` on its first call.
  process.env.POSTGRES_URL = url.toString();
  const scripts = postgres(url.toString(), { max: 1, onnotice: () => {} });
  return {
    exec: (sql) => scripts.unsafe(sql).simple(),
    close: async () => {
      const app = globalThis as unknown as { __bmtDb?: Promise<postgres.Sql> };
      await (await app.__bmtDb)?.end();
      app.__bmtDb = undefined;
      await scripts.end();
      await admin.unsafe(`DROP DATABASE ${name}`);
      await admin.end();
    },
  };
}
