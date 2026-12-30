import type { ComponentProps } from "react";
import { SolidGlyph } from "../glyph";

/**
 * A dropdown: the browser's own list, in a 44px field with the site's arrow. The browser draws its own arrow right at
 * the edge and ignores the field's padding, so that one is hidden. `className` is for layout only; it goes on the box
 * around the field, which holds the arrow.
 */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className={className ? `relative ${className}` : "relative"}>
      <select {...props} className="field field-fixed field-filter cursor-pointer appearance-none pr-7.5 md:pr-9 big-text:pl-2 disabled:cursor-not-allowed" />
      <SolidGlyph name="chevron-down" className="pointer-events-none absolute right-3 top-1/2 size-3 -translate-y-1/2 text-muted" />
    </div>
  );
}
