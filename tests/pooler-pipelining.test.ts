import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { query } from "../src/lib/db";

// Speaks just enough of the Postgres protocol to act like Supabase's pooler in transaction mode: it answers one
// statement at a time, and a connection that sends the next one before the answer never hears back
// (supabase/supavisor#1239).

const message = (type: string, body: Buffer = Buffer.alloc(0)) => {
  const head = Buffer.alloc(5);
  head.write(type, 0);
  head.writeInt32BE(body.length + 4, 1);
  return Buffer.concat([head, body]);
};
const READY = message("Z", Buffer.from("I"));
const DONE = message("C", Buffer.from("SELECT 0\0"));

/** The parameter types of a statement: all text, one for each `$n` in it. */
function parameterTypes(sql: string) {
  const count = new Set(sql.match(/\$\d+/g)).size;
  const body = Buffer.alloc(2 + count * 4);
  body.writeInt16BE(count, 0);
  for (let i = 0; i < count; i++) body.writeInt32BE(25, 2 + i * 4);
  return message("t", body);
}

class Pooler {
  statements = 0;
  overlapping = 0;
  private sockets = new Set<Socket>();
  private server: Server = createServer((socket) => this.serve(socket));

  async listen() {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    return (this.server.address() as AddressInfo).port;
  }

  async close() {
    for (const socket of this.sockets) socket.destroy();
    await new Promise((resolve) => this.server.close(resolve));
  }

  private serve(socket: Socket) {
    this.sockets.add(socket);
    socket.on("error", () => undefined);
    let data: Buffer = Buffer.alloc(0);
    let started = false;
    let busy = false;
    let stuck = false;
    let sql = "";
    const start = () => {
      this.statements++;
      if (busy) {
        this.overlapping++;
        stuck = true;
      }
      busy = true;
    };
    const finish = (reply: Buffer) => setTimeout(() => {
      if (stuck) return;
      busy = false;
      socket.write(Buffer.concat([reply, READY]));
    }, 5);
    socket.on("data", (chunk: Buffer) => {
      data = Buffer.concat([data, chunk]);
      for (;;) {
        const offset = started ? 1 : 0;
        if (data.length < offset + 4) return;
        const size = offset + data.readInt32BE(offset);
        if (data.length < size) return;
        const type = started ? String.fromCharCode(data[0]) : "startup";
        const body = data.subarray(offset + 4, size);
        data = data.subarray(size);
        if (type === "startup") {
          started = true;
          socket.write(Buffer.concat([message("R", Buffer.alloc(4)), READY]));
        } else if (type === "Q") {
          start();
          finish(DONE);
        } else if (type === "P") {
          start();
          sql = body.toString();
          if (!stuck) socket.write(message("1"));
        } else if (type === "D" && !stuck) {
          socket.write(Buffer.concat([parameterTypes(sql), message("n")]));
        } else if (type === "B" && !stuck) {
          socket.write(message("2"));
        } else if (type === "S") {
          finish(DONE);
        }
      }
    });
  }
}

describe("queries through a transaction pooler", () => {
  const holder = globalThis as unknown as { __bmtDb?: Promise<{ end(options: { timeout: number }): Promise<void> }> };
  let previous: typeof holder.__bmtDb;
  let pooler: Pooler;

  beforeEach(async () => {
    previous = holder.__bmtDb;
    holder.__bmtDb = undefined;
    pooler = new Pooler();
    vi.stubEnv("POSTGRES_URL", `postgres://test:test@127.0.0.1:${await pooler.listen()}/test`);
  });
  afterEach(async () => {
    const client = await holder.__bmtDb?.catch(() => undefined);
    await client?.end({ timeout: 0 }).catch(() => undefined);
    holder.__bmtDb = previous;
    await pooler.close();
    vi.unstubAllEnvs();
  });

  it.each([
    ["without parameters", () => query("SELECT 1")],
    ["with parameters", () => query("SELECT ?", ["x"])],
  ])("answers more simultaneous statements than it has connections, %s", async (_, run) => {
    const all = Promise.all(Array.from({ length: 30 }, run));
    all.catch(() => undefined);
    const outcome = await Promise.race([
      all.then(() => "answered"),
      new Promise((resolve) => setTimeout(resolve, 3000, "still waiting")),
    ]);
    expect({ outcome, overlapping: pooler.overlapping }).toEqual({ outcome: "answered", overlapping: 0 });
    expect(pooler.statements).toBeGreaterThanOrEqual(30);
  });
});
