import { TextLink } from "@/components/ui/text-link";
import type { RepoFormState } from "./actions";
import { ReceiptPaper, Rule } from "./receipt-paper";
import { RepoForm } from "./repo-form";

/** The receipt before there is anything on it: what it is, and where the repository goes. */
export function StartReceipt({ start }: { start?: RepoFormState }) {
  return (
    <>
      <ReceiptPaper>
        <h1 className="text-center font-mono text-title font-bold tracking-heading">Commit receipt</h1>
        <p className="mt-3 text-center text-sm leading-relaxed text-muted text-balance">
          How many of a repository&apos;s last 60 commits name an AI co-author?
        </p>
        <Rule />
        <RepoForm start={start} />
      </ReceiptPaper>
      <CountingNote />
    </>
  );
}

/** What the number means and what it can't show. On every version of the page, right under the receipt. */
export function CountingNote() {
  return (
    <p className="mt-8 max-w-sm text-center text-xs leading-relaxed text-muted text-pretty">
      Counts labels in commit messages, such as “Co-authored-by: Claude”. Work without a label doesn&apos;t show, and a
      label doesn&apos;t say how much a tool wrote.{" "}
      <TextLink look="inline" href="/blog/show-hn-ai-co-author-data">How we count</TextLink>
    </p>
  );
}
