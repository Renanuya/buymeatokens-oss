import type { ComponentProps } from "react";

/** How far something is, from 0 to 100, as a bar 8px high. The caller names it: `role="progressbar"` with its values, or `aria-hidden`. */
export function ProgressBar({ percent, className = "", ...props }: Omit<ComponentProps<"div">, "children"> & { percent: number }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-track ${className}`.trimEnd()} {...props}>
      <div className="h-full rounded-full bg-fuel transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
    </div>
  );
}
