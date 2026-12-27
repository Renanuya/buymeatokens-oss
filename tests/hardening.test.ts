import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isAdmin } from "../src/lib/access";
import { decrypt, encrypt } from "../src/lib/crypto";

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("ADMIN_GITHUB_IDS", "1, 22");
});
afterEach(() => vi.unstubAllEnvs());

describe("Stripe key encryption", () => {
  it("round-trips with a fresh IV every time", () => {
    const a = encrypt("rk_test_abc");
    const b = encrypt("rk_test_abc");
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe("rk_test_abc");
  });

  it("refuses a truncated authentication tag", () => {
    const [iv, tag, data] = encrypt("rk_test_abc").split(".");
    const short = Buffer.from(tag, "base64url").subarray(0, 4).toString("base64url");
    expect(() => decrypt([iv, short, data].join("."))).toThrow("Malformed");
  });

  it("refuses a tampered ciphertext", () => {
    const [iv, tag, data] = encrypt("rk_test_abc").split(".");
    const bytes = Buffer.from(data, "base64url");
    bytes[0] ^= 1;
    expect(() => decrypt([iv, tag, bytes.toString("base64url")].join("."))).toThrow();
  });
});

describe("isAdmin", () => {
  it("accepts the listed GitHub account ids", () => {
    expect(isAdmin({ authId: "github:1" })).toBe(true);
    expect(isAdmin({ authId: "github:22" })).toBe(true);
    expect(isAdmin({ authId: "github:2" })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("goes by the account, not by the login it has now", () => {
    vi.stubEnv("ADMIN_GITHUB_LOGINS", "octo-admin");
    const renamed = { login: "new-name", authId: "github:1" };
    const other = { login: "octo-admin", authId: "github:3" };
    expect(isAdmin(renamed)).toBe(true);
    expect(isAdmin(other)).toBe(false);
  });

  it("never accepts a development login", () => {
    expect(isAdmin({ authId: "dev:1" })).toBe(false);
    expect(isAdmin({ authId: "dev:octo-admin" })).toBe(false);
  });

  it("accepts nobody while the list is missing or has anything but numbers in it", () => {
    for (const list of [undefined, "", " , ", "octo-admin", "1, octo-admin", "github:1", "1 22", "1;22", "01", "-1", "1.0"]) {
      vi.stubEnv("ADMIN_GITHUB_IDS", list);
      for (const id of ["1", "22", "01", ""]) expect(isAdmin({ authId: `github:${id}` })).toBe(false);
    }
  });
});

describe("githubRepo", () => {
  it("reads owner and repo from a GitHub link", async () => {
    const { githubRepo } = await import("../src/lib/profile");
    expect(githubRepo("https://github.com/octocat/hello-world")).toBe("octocat/hello-world");
    expect(githubRepo("https://github.com/octocat/hello-world.git")).toBe("octocat/hello-world");
    expect(githubRepo("https://example.com/octocat/hello-world")).toBeNull();
  });

  it("never returns a path that walks up a level", async () => {
    const { githubRepo } = await import("../src/lib/profile");
    expect(githubRepo("https://github.com/../..")).toBeNull();
    expect(githubRepo("https://github.com/octocat/..")).toBeNull();
    expect(githubRepo("https://github.com/./repo")).toBeNull();
    expect(githubRepo("https://github.com/octocat/.github")).toBe("octocat/.github");
  });
});
