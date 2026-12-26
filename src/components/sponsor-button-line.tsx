"use client";

import { CopyIconButton } from "@/components/ui/copy-button";

/** The line for `.github/FUNDING.yml` that points the repository's "Sponsor" button at the creator's page. */
export function fundingLine(pageUrl: string): string {
  return `custom: ["${pageUrl}"]`;
}

/** Offered next to the README badge: the other place on a GitHub repository that can lead to the creator's page. */
export function SponsorButtonLine({ pageUrl, repo = null }: { pageUrl: string; repo?: string | null }) {
  const line = fundingLine(pageUrl);
  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="text-sm font-semibold">GitHub Sponsor button</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Add this line to <code className="font-semibold text-ink">.github/FUNDING.yml</code> in{" "}
        {repo ? <span className="font-semibold text-ink">{repo}</span> : "your repository"}, then turn on Sponsorships in its
        settings on GitHub.
      </p>
      <div className="mt-2.5 flex h-12 min-w-0 items-center gap-2.5 rounded-xl border border-line bg-paper pl-3.5 pr-1.5">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-xs">{line}</code>
        <CopyIconButton
          value={line}
          label="Copy Sponsor button line"
          className="size-9 rounded-lg text-ink/60 hover:bg-tile-active hover:text-ink"
        />
      </div>
    </div>
  );
}
