import type { ComponentProps } from "react";
import { Status } from "@/components/ui/status";
import type { ArticleStatus as State } from "@/lib/article-rules";

const LOOK: Record<State, { state: ComponentProps<typeof Status>["state"]; label: string }> = {
  draft: { state: "off", label: "Draft" },
  in_review: { state: "warning", label: "In review" },
  published: { state: "on", label: "Published" },
  returned: { state: "warning", label: "Needs changes" },
};

/** Where an article stands, for its author. */
export function ArticleStatus({ status }: { status: State }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-note text-muted">
      <Status state={LOOK[status].state} />
      {LOOK[status].label}
    </span>
  );
}
