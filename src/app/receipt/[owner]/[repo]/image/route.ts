import { loadReceipt, receiptProblem } from "@/lib/commit-receipt-cache";
import { downloadImage } from "../../../receipt-image";

/** The tall receipt behind "Download image". */
export async function GET(_request: Request, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  const answer = await loadReceipt(`${owner}/${repo}`);
  if (answer.state === "ok") return downloadImage(answer.receipt);
  const status = answer.state === "busy" || answer.state === "unavailable" ? 503 : 404;
  return new Response(receiptProblem(answer), {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
