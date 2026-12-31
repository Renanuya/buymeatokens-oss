// Drives Chrome through its own debugging protocol and Node's WebSocket, so no browser package is needed.
// It needs Chrome: set CHROME to its path if `google-chrome` isn't it.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Sends one command of the Chrome DevTools Protocol to a tab. */
export type Send = <T = unknown>(method: string, params?: object) => Promise<T>;

export type Chrome = {
  /** An empty tab that shares no cookies with the other tabs. */
  newTab: () => Promise<Send>;
  close: () => Promise<void>;
};

export async function openChrome(args: string[] = []): Promise<Chrome> {
  const profile = mkdtempSync(join(tmpdir(), "chrome-"));
  // Chrome won't start as root, as in a container, unless its sandbox is off. It only opens our own site here.
  const asRoot = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const chrome = spawn(process.env.CHROME ?? "google-chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", ...asRoot, ...args, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise((resolve) => chrome.once("close", resolve));
  const close = async () => {
    chrome.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  };
  try {
    const address = await new Promise<string>((resolve, reject) => {
      let log = "";
      chrome.stderr.on("data", (chunk) => {
        log += chunk;
        const found = log.match(/DevTools listening on (ws:\S+)/);
        if (found) resolve(found[1]);
      });
      chrome.once("error", reject);
      chrome.once("exit", () => reject(new Error(`Chrome stopped: ${log}`)));
    });
    const socket = new WebSocket(address);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    let lastId = 0;
    const sender = (sessionId?: string): Send => (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++lastId;
        const answer = ({ data }: MessageEvent) => {
          const message = JSON.parse(String(data));
          if (message.id !== id) return;
          socket.removeEventListener("message", answer);
          if (message.error) reject(new Error(`${method}: ${message.error.message}`));
          else resolve(message.result);
        };
        socket.addEventListener("message", answer);
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
    const browser = sender();
    return {
      newTab: async () => {
        const { browserContextId } = await browser<{ browserContextId: string }>("Target.createBrowserContext");
        const { targetId } = await browser<{ targetId: string }>("Target.createTarget", { url: "about:blank", browserContextId });
        return sender((await browser<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true })).sessionId);
      },
      close: async () => {
        socket.close();
        await close();
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Runs a function's body in the page, with `values` as its `values`, and returns what it returns. */
export async function run<T>(send: Send, body: string, values: Record<string, string> = {}): Promise<T> {
  const page = await send<{ result: { objectId: string } }>("Runtime.evaluate", { expression: "globalThis" });
  const { result, exceptionDetails } = await send<{ result: { value: T }; exceptionDetails?: { text: string } }>("Runtime.callFunctionOn", {
    objectId: page.result.objectId,
    functionDeclaration: `async function (values) { ${body} }`,
    arguments: [{ value: values }],
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.text);
  return result.value;
}
