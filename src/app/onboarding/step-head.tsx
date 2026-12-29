import type { ReactNode } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { CompactTitle } from "@/components/page-title";
import { IconTile } from "@/components/ui/icon-tile";

/** The top of every setup card: the step's icon on a lilac tile (it pops in), a title and one line. */
export function StepHead({ icon, title, intro }: { icon: SolidGlyphName; title: string; intro: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <IconTile size="lg" tone="strong" className="setup-pop">
        <SolidGlyph name={icon} className="size-5" />
      </IconTile>
      <div className="min-w-0">
        <CompactTitle title={title}>{intro}</CompactTitle>
      </div>
    </div>
  );
}

/** Padding shared by every step; keyed by the step so each one mounts fresh and rises in. */
export function StepBody({ children }: { children: ReactNode }) {
  return <div className="stagger form-inset form-inset-step">{children}</div>;
}
