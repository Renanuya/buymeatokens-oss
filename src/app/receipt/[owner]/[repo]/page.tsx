import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { TextLink } from "@/components/ui/text-link";
import { RECEIPT_PATH, receiptPath, receiptSummary } from "@/lib/commit-receipt";
import { loadReceipt, receiptProblem } from "@/lib/commit-receipt-cache";
import { appUrl } from "@/lib/config";
import { ReceiptCount, ReceiptPaper } from "../../receipt-paper";
import { CountingNote, StartReceipt } from "../../start-receipt";

// One repository's receipt. Rendered per visit, so "try again later" is never kept as a page; the count itself is cached
// (commit-receipt-cache.ts).
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ owner: string; repo: string }> };

// Anyone can make a page for any repository, so search engines get /receipt only. It is not in robots.txt: X and others
// obey that file and would show no picture, and a crawler has to open the page to see this.
const robots: Metadata["robots"] = { index: false, follow: true, googleBot: { index: false, follow: true } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { owner, repo } = await params;
  const answer = await loadReceipt(`${owner}/${repo}`);
  if (answer.state !== "ok") return { title: "Commit receipt", robots, alternates: { canonical: null } };
  const { receipt } = answer;
  const title = `Commit receipt for ${receipt.repo}`;
  const description = receiptSummary(receipt);
  return {
    title,
    description,
    robots,
    alternates: { canonical: null },
    openGraph: { type: "website", siteName: "buymeatokens", url: receiptPath(receipt.repo), title, description },
  };
}

export default async function RepoReceiptPage({ params }: Props) {
  const { owner, repo } = await params;
  const answer = await loadReceipt(`${owner}/${repo}`);
  if (answer.state !== "ok") {
    const problem = receiptProblem(answer);
    const ours = answer.state === "busy" || answer.state === "unavailable";
    return <StartReceipt start={{ repo: answer.state === "invalid" ? "" : `${owner}/${repo}`, ...(ours ? { notice: problem } : { error: problem }) }} />;
  }
  const { receipt } = answer;
  const path = receiptPath(receipt.repo);
  return (
    <>
      <ReceiptPaper printed>
        <ReceiptCount receipt={receipt} />
      </ReceiptPaper>
      <div className="mt-8 flex flex-wrap items-stretch justify-center gap-3">
        <Button look="primary" size="sm" href={`${path}/image`} download rel="nofollow">Download image</Button>
        <CopyButton value={`${appUrl()}${path}`} label="Copy link" />
      </div>
      <TextLink look="arrow" href={RECEIPT_PATH} className="mt-6">Try another repository</TextLink>
      <CountingNote />
      <div className="mt-12 flex w-full max-w-sm flex-col items-center border-t border-line pt-8 text-center">
        <p className="text-sm leading-relaxed text-muted text-balance">
          Do people use what you make? They can help pay for the AI tokens behind it.
        </p>
        <Button look="secondary" size="sm" href="/apply" className="mt-4">Create a support page</Button>
      </div>
    </>
  );
}
