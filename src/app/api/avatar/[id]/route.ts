import { avatarType, readAvatar } from "@/lib/avatars";

/** A creator's uploaded photo. Its address carries a version, so it can be cached for good. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const avatar = await readAvatar(id);
  // Served as the type its bytes are, checked again here, and never as anything a browser would run.
  const type = avatar ? avatarType(avatar.bytes) : null;
  if (!avatar || !type) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(avatar.bytes), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
