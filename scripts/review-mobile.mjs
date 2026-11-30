// Local full-site preview. Review adapters exist only in disposable copies of the app.
import { mkdtempSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { buildReviewApp } from "./mobile-review/build-app.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(join(repo, "node_modules/next"))) throw new Error("Run npm ci first.");
const scratch = mkdtempSync(join(dirname(repo), ".mobile-review-"));
const children = [];
for (const [version, port] of [["before", 3032], ["after", 3031]]) {
  const root = buildReviewApp({ repo, scratch, version, port });
  const child = spawn(process.execPath, [join(repo, "node_modules/next/dist/bin/next"), "dev", root, "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: tmpdir(), TMP: tmpdir(),
      NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1", EMAIL_LIVE_ENABLED: "false",
      POSTGRES_URL: "postgres://review:review@127.0.0.1:9/none", APP_URL: `http://localhost:${port}`,
      SESSION_SECRET: "local-mobile-review-session-secret-only", ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      DEV_LOGIN: "true", GITHUB_CLIENT_ID: "local-review", GITHUB_CLIENT_SECRET: "local-review-only",
    },
  });
  children.push(child);
  child.stdout.on("data", data => process.stdout.write(`[${version}] ${data}`));
  child.stderr.on("data", data => process.stderr.write(`[${version}] ${data}`));
}
console.log("Mobile review: http://localhost:3031/mobile-review");
console.log("Disposable apps:", scratch);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  for (const child of children) child.kill();
  process.exit(0);
});
