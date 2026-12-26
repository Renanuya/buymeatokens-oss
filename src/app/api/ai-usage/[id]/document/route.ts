import { readDocument } from "@/lib/ai-usage";
import { getCurrentUser } from "@/lib/session";

/** An invoice attached to a usage record, for its owner only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const document = user ? await readDocument(user.id, (await params).id) : null;
  // The same answer for "not yours" and "doesn't exist", so ids can't be probed.
  if (!document) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const extension = document.type.split("/")[1];
  return new Response(new Uint8Array(document.bytes), {
    headers: {
      "Content-Type": document.type,
      // A download, never rendered on our origin.
      "Content-Disposition": `attachment; filename="ai-usage-document.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
