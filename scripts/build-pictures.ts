// Takes the pictures that show the site's own parts, from the running site, so its fonts, colours and sizes are in them.
// Run it again when one of those changes, with `npm run dev` in another terminal:
//   npx tsx scripts/build-pictures.ts buttons   the buttons in README.md
//   npx tsx scripts/build-pictures.ts preview   the page search engines show, of the sample creator in a fresh `npm run db:seed`
// It needs Chrome: set CHROME to its path if `google-chrome` isn't it, and SITE if the site isn't on localhost:3000.
// No new dependency: sharp ships with Next.js, and Chrome is driven through Node's own WebSocket.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SolidGlyph, type SolidGlyphName } from "../src/components/glyph";
import { openChrome, run, type Send } from "./lib/chrome";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const site = process.env.SITE ?? "http://localhost:3000";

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
openChrome()
  .then((chrome) => chrome.newTab().then(work).finally(chrome.close))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
