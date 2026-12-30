import { appUrl } from "./config";
import { query } from "./db";
import { hasNul } from "./format";

// Photos creators upload for their page. The browser squares and shrinks a photo to 512px before it's sent, so a
// stored one is small; it's kept in the database (user_avatars) and served from /api/avatar/<user id>.

/** Bigger than any photo the page editor sends after shrinking it. */
export const AVATAR_MAX_BYTES = 400_000;

/**
 * How long a cache may keep an uploaded photo, or a picture drawn with one: a browser a minute, the CDN five. It can be
 * deleted with its account, so no cache keeps it for long without asking again (docs/legal.md).
 */
export const AVATAR_CACHE = "public, max-age=60, s-maxage=300";

const avatarPath = (userId: string) => `/api/avatar/${encodeURIComponent(userId)}`;

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

/** The image type from the file's own first bytes, never from its name or the browser's word. Anything but PNG, JPEG and WebP (SVG included) is refused. */
export function avatarType(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Keep a creator's photo and point their avatar at it. GitHub sign-ins no longer replace it afterwards. */
export async function saveAvatar(userId: string, bytes: Uint8Array, now = Date.now()): Promise<{ url: string } | { error: string }> {
  if (bytes.length === 0) return { error: "Choose a photo first." };
  if (bytes.length > AVATAR_MAX_BYTES) return { error: "That photo is too big. Try a smaller one." };
  const type = avatarType(bytes);
  if (!type) return { error: "Use a PNG, JPEG or WebP photo." };
  // The version in the address makes a new photo show at once, whatever a cache still holds for the old address.
  const url = `${appUrl()}${avatarPath(userId)}?v=${now}`;
  await query(
    `INSERT INTO user_avatars (user_id, content_type, data, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET content_type = excluded.content_type, data = excluded.data, updated_at = excluded.updated_at`,
    [userId, type, Buffer.from(bytes).toString("base64"), now],
  );
  await query("UPDATE users SET avatar_url = ?, avatar_uploaded_at = ? WHERE id = ?", [url, now, userId]);
  return { url };
}

export async function readAvatar(userId: string): Promise<{ type: string; bytes: Uint8Array; updatedAt: number } | null> {
  if (hasNul(userId)) return null;
  const row = (await query("SELECT content_type, data, updated_at FROM user_avatars WHERE user_id = ?", [userId])).rows[0];
  if (!row) return null;
  return { type: String(row.content_type), bytes: new Uint8Array(Buffer.from(String(row.data), "base64")), updatedAt: Number(row.updated_at) };
}

/** Whether this creator's avatar is a photo they uploaded, not their GitHub one. */
export function isUploadedAvatar(userId: string, avatarUrl: string | null): boolean {
  return avatarUrl !== null && URL.canParse(avatarUrl) && new URL(avatarUrl).pathname === avatarPath(userId);
}

/**
 * A creator's uploaded photo as a PNG data URL, `size` pixels square, or null. For link previews, whose renderer can't
 * draw WebP, the type the page editor sends.
 */
export async function avatarPng(userId: string, size: number): Promise<string | null> {
  try {
    const { default: sharp } = await import("sharp");
    const avatar = await readAvatar(userId);
    if (!avatar || !avatarType(avatar.bytes)) return null;
    // A small file can still unpack to a huge picture. The editor sends 512px, so this limit is far above any real photo.
    const png = await sharp(avatar.bytes, { limitInputPixels: 4096 * 4096 }).resize(size, size, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
