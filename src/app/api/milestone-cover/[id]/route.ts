import { avatarType } from "@/lib/avatars";
import { readCover } from "@/lib/milestones";
import { getCurrentUser } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getCurrentUser().catch(() => null);
  const cover = await readCover((await params).id, viewer?.id ?? null);
  const type = cover ? avatarType(cover.bytes) : null;
  if (!cover || !type) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(cover.bytes), {
    headers: {
      "Content-Type": type,
      // An unpublished cover is only for its owner, so shared caches must not keep it.
      "Cache-Control": cover.isPublic ? "public, max-age=60" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
