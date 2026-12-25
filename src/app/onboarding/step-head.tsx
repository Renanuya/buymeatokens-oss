import type { ReactNode } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";

/** The top of every setup card: the step's icon on a lilac tile (it pops in), a title and one line. */
export function StepHead({ icon, title, intro }: { icon: SolidGlyphName; title: string; intro: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <span className="setup-pop grid size-11 shrink-0 place-items-center rounded-[13px] bg-lilac text-ink sm:size-12 sm:rounded-[14px]">
        <SolidGlyph name={icon} className="size-5" />
      </span>
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-semibold leading-[1.15] tracking-[-0.035em] sm:text-[28px]">{title}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted sm:text-[15px]">{intro}</p>
      </div>
    </div>
  );
}

/** Padding shared by every step; keyed by the step so each one mounts fresh and rises in. */
export function StepBody({ children }: { children: ReactNode }) {
  return <div className="stagger form-inset form-inset-step">{children}</div>;
}
