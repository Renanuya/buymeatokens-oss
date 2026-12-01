// Optional evidence runner: npx --yes --package=playwright -- node scripts/mobile-review/capture.mjs
// Uses a fresh headless Chromium context, synthetic local data and no saved browser profile.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, delimiter, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const output = join(repo, "docs/reviews/mobile-interface/screenshots");
mkdirSync(output, { recursive: true });
const checksOnly = process.argv.includes("--checks-only");
const packageBin = process.env.PATH.split(delimiter).find(directory => existsSync(resolve(directory, "../playwright/package.json")));
if (!packageBin) throw new Error("Run with npx --yes --package=playwright -- node scripts/mobile-review/capture.mjs");
const { chromium } = await import(pathToFileURL(resolve(packageBin, "../playwright/index.mjs")).href);
const executablePath = process.env.MOBILE_REVIEW_BROWSER || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const results = {
  capturedAt: new Date().toISOString(), browser: browser.version(),
  baseline: execFileSync("git", ["rev-parse", "4cd04b3"], { cwd: repo, encoding: "utf8" }).trim(),
  implementation: execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim(),
  note: "Fresh headless Chromium, CSS viewports and synthetic in-memory data. No Safari/device certification.",
  screenshots: checksOnly ? JSON.parse(readFileSync(join(output, "browser-results.json"), "utf8")).screenshots : [], checks: [], consoleErrors: [],
};
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
await context.addCookies([3031, 3032].map(port => ({ name: "__review_user", value: "creator", url: `http://localhost:${port}` })));
await context.route("**/*", route => {
  const url = new URL(route.request().url());
  return ["data:", "about:", "blob:"].includes(url.protocol)
    || (["localhost", "127.0.0.1"].includes(url.hostname) && ["3031", "3032"].includes(url.port))
    ? route.continue() : route.abort();
});
const page = await context.newPage();
page.on("pageerror", error => results.consoleErrors.push(error.message));
page.setDefaultTimeout(20000);
page.setDefaultNavigationTimeout(90000);

async function open(version, pathname, width = 390, height = 844, persona = "creator") {
  const origin = `http://localhost:${version === "before" ? 3032 : 3031}`;
  await context.addCookies([
    { name: "__review_user", value: persona, url: origin },
    { name: "bmt_signed_in", value: persona === "visitor" ? "" : "1", url: origin },
  ]);
  await page.setViewportSize({ width, height });
  const response = await page.goto(origin + pathname, { waitUntil: "networkidle" });
  assert.equal(response.status(), 200, `${version} ${pathname}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}
async function capture(name, { fullPage = false } = {}) {
  await page.screenshot({ path: join(output, name), fullPage, animations: "disabled" });
  results.screenshots.push({ name, url: page.url(), viewport: page.viewportSize(), fullPage });
  console.log("Captured", name);
}
async function check(label, run) {
  await run();
  results.checks.push(label);
  console.log("PASS", label);
}

try {
  if (!checksOnly) for (const version of ["before", "after"]) {
    for (const width of [390, 1440]) {
      const height = width === 390 ? 844 : 1000;
      for (const [name, pathname, persona] of [
        ["home", "/", "visitor"], ["profile", "/demo-full", "visitor"], ["supporters", "/demo-full", "visitor"],
        ["dashboard", "/dashboard", "creator"], ["settings", "/dashboard/settings", "creator"],
        ["setup", "/onboarding/project", "setup"],
      ]) {
        await open(version, pathname, width, height, persona);
        if (name === "home") await page.waitForTimeout(1800);
        if (name === "supporters") await page.locator("#supporters").evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
        if (name === "settings") await page.getByRole("button", { name: "Preview", exact: true }).last().scrollIntoViewIfNeeded();
        if (name === "setup") await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await capture(`${version}-${name}-${width}.png`);
      }
    }
  }
  if (!checksOnly) {
    await open("after", "/", 390, 844, "visitor");
    await capture("after-home-full-390.png", { fullPage: true });
    await open("after", "/faq", 390, 844, "visitor");
    await capture("after-faq-390.png");
  }
  await open("after", "/dashboard/settings");
  const previewButton = page.locator(".dashboard-actions").getByRole("button", { name: "Preview", exact: true });
  await previewButton.click();
  const dialog = page.getByRole("dialog", { name: "Page preview" });
  await dialog.waitFor();
  if (!checksOnly) await capture("after-preview-390.png");
  await check("Preview contains keyboard focus and Escape returns it to the invoker", async () => {
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press(i % 2 ? "Shift+Tab" : "Tab");
      assert.equal(await dialog.evaluate(element => element.contains(document.activeElement)), true);
    }
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await previewButton.evaluate(element => document.activeElement === element), true);
  });
  await check("Preview Save closes the dialog before invalid-field validation focuses the editor", async () => {
    await page.getByLabel("Display name", { exact: true }).fill("");
    await previewButton.click();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await page.getByLabel("Display name", { exact: true }).evaluate(element => document.activeElement === element), true);
  });
  await open("after", "/dashboard");
  await check("All five phone destinations fit the viewport and select the correct route", async () => {
    const navigation = page.getByRole("navigation", { name: "Dashboard", exact: true });
    const links = navigation.getByRole("link");
    assert.equal(await links.count(), 5);
    for (const destination of ["Analytics", "Page", "Payments", "Account", "Overview"]) {
      const link = navigation.getByRole("link", { name: destination, exact: true });
      const box = await link.boundingBox();
      assert(box && box.x >= 0 && box.x + box.width <= 390 && box.height >= 44);
      const href = await link.getAttribute("href");
      await link.click();
      await page.waitForURL(url => url.pathname === href);
      await page.waitForFunction(href => document.querySelector('nav[aria-label="Dashboard"] a[aria-current="page"]')?.getAttribute("href") === href, href);
      await page.waitForLoadState("networkidle");
      assert.equal(await link.getAttribute("aria-current"), "page");
      assert.equal(await navigation.locator('[aria-current="page"]').count(), 1);
    }
  });
  await check("README tabs support arrows/Home/End and retain badge choices", async () => {
    const badge = page.getByRole("tab", { name: "Badge", exact: true });
    await badge.click();
    await page.getByRole("radio", { name: "Compact", exact: true }).click();
    await page.getByRole("tab", { name: "Website", exact: true }).click();
    await badge.click();
    assert.equal(await page.getByRole("radio", { name: "Compact", exact: true }).getAttribute("aria-checked"), "true");
    await badge.focus();
    for (const [key, name] of [["ArrowRight", "Supporter wall"], ["End", "Website"], ["Home", "Badge"], ["ArrowLeft", "Website"]]) {
      await page.keyboard.press(key);
      const tab = page.getByRole("tab", { name, exact: true });
      assert.equal(await tab.getAttribute("aria-selected"), "true");
      assert.equal(await tab.evaluate(element => element === document.activeElement), true);
    }
  });
  await check("Account disclosure closes with Escape and returns focus", async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    const trigger = page.getByRole("button", { name: "Account options for Ada Morgan" });
    await trigger.click();
    await page.getByRole("navigation", { name: "Account options", exact: true }).getByRole("link", { name: "Edit page", exact: true }).focus();
    await page.keyboard.press("Escape");
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await trigger.evaluate(element => element === document.activeElement), true);
  });
  await check("Account disclosure closes when Tab leaves the last control", async () => {
    const trigger = page.getByRole("button", { name: "Account options for Ada Morgan" });
    await trigger.click();
    await page.getByRole("button", { name: "Log out", exact: true }).focus();
    await page.keyboard.press("Tab");
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  });
  await open("after", "/", 390, 844, "visitor");
  await check("Phone site menu closes on Escape, then navigates with a current-page marker", async () => {
    const trigger = page.locator('summary[aria-label="Menu"]:visible');
    await trigger.click();
    const directory = page.getByRole("navigation", { name: "Site navigation", exact: true }).getByRole("link", { name: "Directory", exact: true });
    await directory.focus();
    await page.keyboard.press("Escape");
    assert.equal(await trigger.evaluate(element => element === document.activeElement), true);
    assert.equal(await page.locator("details[open]").count(), 0);
    await trigger.click();
    await directory.click();
    await page.waitForURL("**/directory");
    assert.equal(await page.locator("details[open]").count(), 0);
    await trigger.click();
    assert.equal(await directory.getAttribute("aria-current"), "page");
  });
  await open("after", "/demo-full", 390, 844, "visitor");
  await check("Support details survive collapse and PayPal/USDC choices update the displayed amount", async () => {
    const disclosure = page.getByRole("button", { name: /(?:Add|Edit) your name/ });
    await disclosure.click();
    await page.getByLabel("Your name", { exact: true }).fill("Review visitor");
    await page.getByLabel("Message", { exact: true }).fill("A little fuel for the next release.");
    await disclosure.click();
    await disclosure.click();
    assert.equal(await page.getByLabel("Your name", { exact: true }).inputValue(), "Review visitor");
    assert.equal(await page.getByLabel("Message", { exact: true }).inputValue(), "A little fuel for the next release.");
    await page.getByLabel("Custom amount in millions of AI tokens").fill("7");
    const methods = page.getByRole("group", { name: "Payment method", exact: true });
    await methods.getByRole("button", { name: "USDC", exact: true }).click();
    assert.equal(await methods.getByRole("button", { name: "USDC", exact: true }).getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByRole("button", { name: "Support with $21", exact: true }).count(), 1);
    await methods.getByRole("button", { name: "PayPal", exact: true }).click();
    assert.equal(await page.getByRole("button", { name: "Pay $21 with PayPal", exact: true }).count(), 1);
  });
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    for (const [pathname, persona] of [
      ["/", "visitor"], ["/demo-full", "visitor"], ["/directory", "visitor"],
      ["/dashboard", "creator"], ["/dashboard/analytics", "creator"], ["/dashboard/settings", "creator"],
      ["/dashboard/stripe", "creator"], ["/dashboard/account", "creator"], ["/onboarding/project", "setup"],
    ]) {
      await open("after", pathname, width, width === 1440 ? 1000 : 844, persona);
      await check(`No document overflow: ${pathname} at ${width}px`, async () => {
        const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
        assert(dimensions.scroll <= dimensions.viewport + 1, JSON.stringify(dimensions));
      });
    }
  }
  assert.equal(results.consoleErrors.length, 0, results.consoleErrors.join("\n"));
} finally {
  writeFileSync(join(output, "browser-results.json"), JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
