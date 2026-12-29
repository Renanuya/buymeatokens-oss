import type { ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { Card } from "./card";
import { IconTile } from "./icon-tile";

/**
 * Something people have to know, in a card of its own: an icon and the text, with room on the right (below on phones)
 * for one button, `action`. A short note that belongs to a field or a form is a Message tone="info".
 */
export function Notice({ role, action, className = "", children }: { role?: "note" | "status"; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Card inset="compact" role={role} className={`flex flex-col gap-3 sm:flex-row sm:items-center ${className}`.trimEnd()}>
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <IconTile size="sm" tone="soft"><SolidGlyph name="info" /></IconTile>
        <div className="min-w-0 text-sm leading-relaxed wrap-anywhere">{children}</div>
      </div>
      {action}
    </Card>
  );
}
