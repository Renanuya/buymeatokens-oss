import { loadReceipt } from "@/lib/commit-receipt-cache";
import { previewImage, PREVIEW_SIZE } from "../../receipt-image";

// The receipt itself as the link preview. Without a count (GitHub is busy, the repository is gone) it is the blank one,
// which nothing may keep.

export const alt = "A commit receipt: how many recent commits have an AI co-author line";
export const size = PREVIEW_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  const answer = await loadReceipt(`${owner}/${repo}`);
  return answer.state === "ok" ? previewImage(answer.receipt) : previewImage(null, "no-store");
}
