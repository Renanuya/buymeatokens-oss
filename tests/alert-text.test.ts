import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { alertText } from "../src/lib/alert-text";

const sources = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
const CALL = /(?:reportError|recordOpsEvent|run|load)\(\s*["'`](\[[^\]]+\][^"'`$]*)/g;
const tags = [...new Set(sources.flatMap((file) => [...readFileSync(join("src", file), "utf8").matchAll(CALL)].map((match) => match[1].trim())))];

describe("alerts in plain words", () => {
  it("knows every problem the code reports", () => {
    expect(tags.length).toBeGreaterThan(40);
    expect(tags.filter((tag) => !tag.startsWith("[server]") && alertText(tag).title === tag)).toEqual([]);
  });

  it("puts the longer tag before the one it starts with", () => {
    expect(alertText("[report] A page was reported").link?.href).toBe("/admin/reports");
    expect(alertText("[report] not saved").title).toBe("A report couldn't be saved");
    expect(alertText("[cron] USDC pause emails").area).toBe("emails");
    expect(alertText("[cron] prune webhooks").area).toBe("site");
    expect(alertText("[paypal ipn] pending at PayPal: echeck").title).toBe("PayPal is holding a payment");
  });

  it("names the address of a server error, and shows an unknown tag as it is", () => {
    expect(alertText("[server] GET /[username]").title).toBe("Error on /[username]");
    expect(alertText("[something new] broke")).toMatchObject({ area: "site", title: "[something new] broke" });
  });
});
