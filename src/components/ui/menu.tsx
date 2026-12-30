import type { ReactNode } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { Anchor, type AnchorProps } from "./text-link";

// The panels that open under the header: the account menu and the phone menu. Opening and closing is theirs.

/** The panel itself. The caller places it and sets its width. */
export const MENU = "rounded-panel border border-line bg-raised p-1.5 shadow-menu";

const ROW = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-tile aria-[current=page]:bg-lilac-soft big-text:min-h-10";

/** One row of a menu, as a link. */
export function MenuLink({ icon, className, children, ...props }: AnchorProps & { icon?: SolidGlyphName }) {
  return (
    <Anchor className={className ? `${ROW} ${className}` : ROW} {...props}>
      {icon && <SolidGlyph name={icon} className="size-4 shrink-0 text-muted" />}
      {children}
    </Anchor>
  );
}

/** One row of a menu that submits its form, like "Log out". */
export function MenuSubmit({ icon, children }: { icon: SolidGlyphName; children: ReactNode }) {
  return (
    <button type="submit" className={`${ROW} cursor-pointer`}>
      <SolidGlyph name={icon} className="size-4 shrink-0 text-muted" />
      {children}
    </button>
  );
}

/** A row with a control on its right, like the theme switch. */
export function MenuControl({ label, children }: { label: string; children: ReactNode }) {
  return <div className="col-span-full flex min-h-11 flex-wrap items-center justify-between gap-2 pl-3 pr-1.5 text-sm font-medium">{label} {children}</div>;
}

export function MenuLine() {
  return <div className="col-span-full mx-1.5 my-1 h-px bg-line" />;
}
