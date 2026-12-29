import type { ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { TextLink } from "@/components/ui/text-link";

/** One article's page in the dashboard: the narrow column of Payments and Account, with the way back to the list. */
export function ArticlePage({ title, line, children }: { title: string; line: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <TextLink look="quiet" href="/dashboard/articles" className="inline-flex items-center gap-2"><SolidGlyph name="arrow-left" className="size-3" />All articles</TextLink>
      <h1 className="mt-4 font-display text-title font-semibold leading-tight tracking-heading">{title}</h1>
      <div className="mt-1 text-lead text-muted">{line}</div>
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
}
