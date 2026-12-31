import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/db", async (original) => (await import("./support/test-db")).mockDb(await original()));

import { creatorsCsv, getRegistrations } from "../src/lib/creator-activity";
import { SCHEMA } from "../src/lib/db";
import { setSignupSource, upsertAuthUser } from "../src/lib/users";
import { openTestDb, type TestDb } from "./support/test-db";
import { readSignupSource, signupSourceFrom } from "../src/lib/signup-source";

const from = (landingUrl: string, referrer: string) =>
  signupSourceFrom({ landingUrl, referrer, ownHost: "buymeatokens.com" });

describe("signup source", () => {
  it("prefers the landing page's ref tag over the referrer", () => {
    expect(from("https://buymeatokens.com/?ref=reel-json", "https://l.instagram.com/")).toBe("tag:reel-json");
  });

  it("falls back to the referring site, or a direct visit", () => {
    expect(from("https://buymeatokens.com/", "https://www.google.com/search?q=x")).toBe("search");
    expect(from("https://buymeatokens.com/", "")).toBe("direct");
  });

  it("accepts only sources it knows", () => {
    expect(readSignupSource("site:dev.to")).toBe("site:dev.to");
    for (const bad of [null, "", "nonsense", "<script>", `tag:${"a".repeat(200)}`]) expect(readSignupSource(bad)).toBeNull();
  });
});

describe("the source on the account", () => {
  let db: TestDb;
  beforeAll(async () => {
    db = await openTestDb();
    await db.exec(SCHEMA);
    await db.exec(SCHEMA);
  });
  afterAll(() => db.close());

  it("is saved once and ends the row in the admin export", async () => {
    const user = await upsertAuthUser({ authId: "github:1", login: "maker", email: null, name: "Maker", avatarUrl: null });
    const lastField = async () => creatorsCsv(await getRegistrations([user.id])).trimEnd().split("\r\n").map((line) => line.split(",").at(-1));
    expect(await lastField()).toEqual(["signup_source", ""]);
    await setSignupSource(user.id, "tag:reel");
    await setSignupSource(user.id, "github");
    expect(await lastField()).toEqual(["signup_source", "tag:reel"]);
  });
});
