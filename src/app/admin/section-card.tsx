import type { ReactNode } from "react";
import { Card, CardHead } from "@/components/ui/card";

/** A titled card whose rows run edge to edge, with room on the right of the title for a link. */
export function SectionCard({ id, title, more, className = "", children }: {
  id?: string; title: string; more?: ReactNode; className?: string; children: ReactNode;
}) {
  return (
    <Card as="section" inset="none" id={id} className={`scroll-mt-6 overflow-hidden ${className}`.trimEnd()}>
      <div className="border-b border-line px-5 pt-5 pb-4 sm:px-6 sm:pt-6"><CardHead title={title}>{more}</CardHead></div>
      {children}
    </Card>
  );
}

/** The one line a card or list shows when there is nothing in it. */
export const Nothing = ({ children }: { children: ReactNode }) => <p className="px-5 py-8 text-sm text-muted sm:px-6">{children}</p>;
