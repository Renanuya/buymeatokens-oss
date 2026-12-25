import type { ComponentProps } from "react";

/**
 * A dropdown: the browser's own list, in a 44px field with the site's arrow. The browser draws its own arrow right at
 * the edge and ignores the field's padding, so that one is hidden. `className` is for layout only; it goes on the box
 * around the field, which holds the arrow.
 */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className={className ? `relative ${className}` : "relative"}>
      <select {...props} className="field field-fixed cursor-pointer appearance-none pr-7.5 md:pr-9 disabled:cursor-not-allowed" />
      <svg viewBox="2 2 20 20" fill="currentColor" aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-3 -translate-y-1/2 text-muted">
        <path d="m4.5 6.5 7.5 7.5 7.5-7.5 2.5 2.5-10 10L2 9l2.5-2.5Z" />
      </svg>
    </div>
  );
}
