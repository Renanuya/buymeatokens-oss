import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ db: null as unknown as PGlite, userId: "maker", revalidatePath: vi.fn() }));

vi.mock("../src/lib/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/db")>();
  return {
    ...original,
    query: async (sql: string, args: unknown[] = []) => {
      let index = 0;
      const result = await mocks.db.query(sql.replace(/\?/g, () => `$${++index}`), args);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
});
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("../src/lib/session", async () => {
  const users = await import("../src/lib/users");
  return { requireCreator: async () => users.getUserById(mocks.userId) };
});

import { uploadAvatarAction } from "../src/app/dashboard/settings/avatar-actions";
import { GET as avatarRoute } from "../src/app/api/avatar/[id]/route";
import { AVATAR_MAX_BYTES, avatarType, readAvatar, saveAvatar } from "../src/lib/avatars";
import { SCHEMA, query } from "../src/lib/db";
import { TERMS_VERSION } from "../src/lib/legal/config";
import { getUserById, upsertAuthUser } from "../src/lib/users";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const WEBP = new Uint8Array([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBPVP8 ")]);
const SVG = new Uint8Array(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'));

beforeAll(async () => {
  mocks.db = new PGlite();
  await mocks.db.exec(SCHEMA);
});
afterAll(async () => {
  await mocks.db.close();
});
beforeEach(async () => {
  await mocks.db.exec("TRUNCATE users CASCADE");
  mocks.revalidatePath.mockReset();
  await query(
    `INSERT INTO users (id, auth_id, login, display_name, avatar_url, username, created_at, terms_version, terms_accepted_at, age_confirmed_at)
     VALUES ('maker', 'github:42', 'maker', 'Maker', 'https://avatars.githubusercontent.com/u/42', 'maker', 1, ?, 1, 1)`,
    [TERMS_VERSION],
  );
});

describe("uploaded photos", () => {
  it("knows an image by its bytes and refuses SVG and anything else", () => {
    expect(avatarType(PNG)).toBe("image/png");
    expect(avatarType(JPEG)).toBe("image/jpeg");
    expect(avatarType(WEBP)).toBe("image/webp");
    expect(avatarType(SVG)).toBeNull();
    expect(avatarType(new Uint8Array(Buffer.from("GIF89a")))).toBeNull();
    expect(avatarType(new Uint8Array())).toBeNull();
  });

  it("keeps the photo, points the avatar at it and serves it as an image only", async () => {
    expect(await saveAvatar("maker", SVG)).toEqual({ error: "Use a PNG, JPEG or WebP photo." });
    expect(await saveAvatar("maker", new Uint8Array(AVATAR_MAX_BYTES + 1))).toMatchObject({ error: expect.stringMatching(/too big/) });
    const saved = await saveAvatar("maker", PNG, 1234);
    expect(saved).toEqual({ url: "http://localhost:3000/api/avatar/maker?v=1234" });
    expect((await getUserById("maker"))?.avatarUrl).toBe("http://localhost:3000/api/avatar/maker?v=1234");
    expect(await readAvatar("maker")).toEqual({ type: "image/png", bytes: PNG });

    const res = await avatarRoute(new Request("http://localhost/api/avatar/maker"), { params: Promise.resolve({ id: "maker" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
    const missing = await avatarRoute(new Request("http://localhost/api/avatar/nobody"), { params: Promise.resolve({ id: "nobody" }) });
    expect(missing.status).toBe(404);
  });

  it("isn't replaced by the GitHub avatar at the next sign-in", async () => {
    const signIn = () => upsertAuthUser({ authId: "github:42", login: "maker", email: null, name: "Maker", avatarUrl: "https://avatars.githubusercontent.com/u/42?v=9" });
    await signIn();
    expect((await getUserById("maker"))?.avatarUrl).toBe("https://avatars.githubusercontent.com/u/42?v=9");
    await saveAvatar("maker", JPEG, 99);
    await signIn();
    expect((await getUserById("maker"))?.avatarUrl).toBe("http://localhost:3000/api/avatar/maker?v=99");
  });

  it("takes an upload from the page editor and refreshes where the photo shows", async () => {
    const form = new FormData();
    form.set("avatar", new File([WEBP], "avatar.webp", { type: "image/webp" }));
    expect(await uploadAvatarAction(form)).toMatchObject({ url: expect.stringContaining("/api/avatar/maker?v=") });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/maker");

    const fake = new FormData();
    // The browser's word doesn't count: these bytes aren't an image.
    fake.set("avatar", new File([SVG], "avatar.png", { type: "image/png" }));
    expect(await uploadAvatarAction(fake)).toEqual({ error: "Use a PNG, JPEG or WebP photo." });
    expect(await uploadAvatarAction(new FormData())).toEqual({ error: "Choose a photo first." });
  });
});
