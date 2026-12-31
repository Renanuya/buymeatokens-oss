import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Runs the production build (`npm run build` first) against `databaseUrl`, with `providers` in place of Stripe and PayPal. */
export async function startSite(databaseUrl: string, providers: string) {
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const cronSecret = randomBytes(32).toString("base64");
  const server = spawn(process.execPath, ["--import", "./e2e/providers-only.mjs", "node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "production",
      // As on a pull request's test site: the login without GitHub works, and PayPal is its sandbox.
      VERCEL_ENV: "preview",
      DEV_LOGIN: "true",
      APP_URL: url,
      POSTGRES_URL: databaseUrl,
      SESSION_SECRET: randomBytes(32).toString("base64"),
      ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      CRON_SECRET: cronSecret,
      EMAIL_LIVE_ENABLED: "false",
      E2E_STRIPE_URL: providers,
      PAYPAL_IPN_VERIFY_URL: `${providers}/paypal-check`,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => (log += chunk));
  const stopped = new Promise((resolve) => server.once("close", resolve));
  const close = async () => {
    server.kill();
    await stopped;
  };

  for (const until = Date.now() + 30_000; ; ) {
    if ((await fetch(`${url}/login`).catch(() => null))?.ok) break;
    if (Date.now() > until || server.exitCode !== null) {
      await close();
      throw new Error(`The site didn't start. Is it built?\n${log}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return {
    url,
    /** What the server printed so far. */
    log: () => log,
    /** The daily job. */
    reconcile: async () => {
      const res = await fetch(`${url}/api/cron/reconcile`, { headers: { Authorization: `Bearer ${cronSecret}` } });
      if (!res.ok) throw new Error(`The daily job answered ${res.status}`);
      return (await res.json()) as { checked: number; paid: number };
    },
    close,
  };
}
