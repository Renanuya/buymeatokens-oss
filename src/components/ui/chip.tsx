import type { ComponentProps } from "react";
import { Anchor, type AnchorProps } from "./text-link";

type ChipProps = { picked?: boolean } & (AnchorProps | (Omit<ComponentProps<"button">, "type"> & { type: "button" | "submit"; href?: undefined }));

/**
 * A small suggestion to click: a name to use, a goal idea, a category. 32px high. `picked` is only how it looks: say it
 * to screen readers too, with aria-pressed when a click turns it on and off. `className` is for layout only.
 */
export function Chip({ picked = false, className, ...props }: ChipProps) {
  const classes = `inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-left text-xs font-medium text-ink transition [overflow-wrap:anywhere] ${
    picked ? "choice-selected" : "border-button-edge bg-surface not-disabled:hover:border-selected-edge not-disabled:hover:bg-lilac-soft disabled:cursor-not-allowed disabled:opacity-40"
  }${className ? ` ${className}` : ""}`;
  return props.href === undefined ? <button className={classes} {...props} /> : <Anchor className={classes} {...props} />;
}
