import type { ReactNode } from "react";
import { CompactTitle } from "@/components/page-title";
import { BackLink } from "@/components/ui/text-link";

/** One article's page in the dashboard: the narrow column of Payments and Account, with the way back to the list. */
export function ArticlePage({ title, line, children }: { title: string; line: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/dashboard/articles" className="mb-4">All articles</BackLink>
      <CompactTitle title={title}>{line}</CompactTitle>
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
}
