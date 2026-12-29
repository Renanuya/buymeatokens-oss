// Takes the pictures that show the site's own parts, from the running site, so its fonts, colours and sizes are in them.
// Run it again when one of those changes, with `npm run dev` in another terminal:
//   npx tsx scripts/build-pictures.ts buttons   the buttons in README.md
//   npx tsx scripts/build-pictures.ts preview   the page search engines show, of the sample creator in a fresh `npm run db:seed`
// It needs Chrome: set CHROME to its path if `google-chrome` isn't it, and SITE if the site isn't on localhost:3000.
// No new dependency: sharp ships with Next.js, and Chrome is driven through Node's own WebSocket.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SolidGlyph, type SolidGlyphName } from "../src/components/glyph";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const site = process.env.SITE ?? "http://localhost:3000";

type Send = <T = unknown>(method: string, params?: object) => Promise<T>;

/** Opens one empty tab and hands over the function that talks to it. */
async function withTab(work: (send: Send) => Promise<void>) {
  const profile = mkdtempSync(join(tmpdir(), "pictures-"));
  // Chrome won't start as root, as in a container, unless its sandbox is off. It only opens our own site here.
  const asRoot = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const chrome = spawn(process.env.CHROME ?? "google-chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", ...asRoot, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise((resolve) => chrome.once("close", resolve));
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
    let sessionId: string | undefined;
    const send: Send = (method, params = {}) =>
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
    const { targetId } = await send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
    sessionId = (await send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true })).sessionId;
    await work(send);
    socket.close();
  } finally {
    chrome.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true });
  }
}

/** Runs a function's body in the page, with `values` as its `values`, and returns what it returns. */
async function run<T>(send: Send, body: string, values: Record<string, string> = {}): Promise<T> {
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

async function open(send: Send, path: string, screen: { width: number; height: number; deviceScaleFactor: number }) {
  await send("Emulation.setDeviceMetricsOverride", { ...screen, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }, { name: "prefers-reduced-motion", value: "reduce" }] });
  const { ok, status } = await fetch(site + path);
  if (!ok) throw new Error(`${site}${path} answered ${status}.`);
  await send("Page.navigate", { url: site + path });
  // Until the page itself is there, this still runs in the empty tab.
  for (;;) {
    const ready = await run<boolean>(send, `return location.href !== "about:blank" && document.readyState === "complete" && (await document.fonts.ready, true);`).catch(() => false);
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function picture(send: Send, clip: { width: number; height: number }): Promise<Buffer> {
  const { data } = await send<{ data: string }>("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, ...clip, scale: 1 } });
  return Buffer.from(data, "base64");
}

const BUTTONS: { file: string; icon: SolidGlyphName; label: string; look: "btn-dark" | "btn-line" }[] = [
  { file: "create", icon: "plus", label: "Create your page", look: "btn-dark" },
  { file: "docs", icon: "text", label: "Docs", look: "btn-line" },
  { file: "roadmap", icon: "flag", label: "Roadmap", look: "btn-line" },
  { file: "discord", icon: "discord", label: "Discord", look: "btn-line" },
];

// As high as the README badge.
const HEIGHT = 36;
// On a phone the main button is as wide as the row of three below it, with the spaces between them.
const PHONE_ROW = 301;

async function buttons(send: Send) {
  // Only the site's styles and fonts are needed. Its scripts would put the page back while the buttons are being drawn.
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  await open(send, "/", { width: 400, height: 100, deviceScaleFactor: 3 });
  await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const theme of ["light", "dark"]) {
    for (const phone of [false, true]) {
      for (const { file, icon, label, look } of BUTTONS) {
        const wide = phone && look === "btn-dark";
        const html = renderToStaticMarkup(
          createElement("div", { style: { position: "fixed", inset: "0 auto auto 0" } },
            createElement("span", { className: `${look} ${phone ? "px-3 text-note" : "px-4"}`, style: { height: HEIGHT, width: wide ? PHONE_ROW : undefined } },
              createElement(SolidGlyph, { name: icon, className: "size-4" }), label)),
        );
        // A picture is a whole number of pixels wide, so the button is too.
        const width = await run<number>(send, `
          document.documentElement.dataset.theme = values.theme;
          document.documentElement.style.background = document.body.style.background = "none";
          document.body.innerHTML = values.html;
          await document.fonts.ready;
          const button = document.querySelector("span");
          button.style.width = Math.ceil(button.getBoundingClientRect().width) + "px";
          return button.offsetWidth;`, { theme, html });
        const name = `.github/assets/readme/button-${file}${phone ? "-phone" : ""}-${theme}.webp`;
        writeFileSync(join(root, name), await sharp(await picture(send, { width, height: HEIGHT })).webp({ lossless: true }).toBuffer());
        console.log(`${name} ${width}x${HEIGHT}`);
      }
    }
  }
}

async function preview(send: Send) {
  const screen = { width: 1440, height: 1000 };
  await open(send, "/demo-full", { ...screen, deviceScaleFactor: 1 });
  // The button of `next dev` is no part of the page. The creator and the numbers are made up, so the picture says so.
  await run(send, `
    document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal { display: none }" }));
    const link = document.querySelector("header a[href='/apply']");
    link.replaceWith(Object.assign(document.createElement("span"), { className: "text-note text-muted", textContent: "Example creator page · Preview only" }));`);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const name = "public/images/creator-support-preview.webp";
  writeFileSync(join(root, name), await sharp(await picture(send, screen)).webp({ quality: 90 }).toBuffer());
  console.log(`${name} ${screen.width}x${screen.height}`);
}

const work = { buttons, preview }[process.argv[2] ?? ""];
if (!work) throw new Error("Say which pictures: buttons or preview.");
withTab(work).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
