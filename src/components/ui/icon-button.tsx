import type { ComponentProps } from "react";

const SIZES = { sm: "size-8", md: "size-9", lg: "size-10" } as const;
const SHAPES = { square: "rounded-lg", round: "rounded-full" } as const;
const TONES = {
  /** No edge until hovered: close, dismiss, remove. */
  plain: "text-muted transition hover:bg-tile hover:text-ink",
  /** Stands on its own in a header. */
  outline:
    "border border-button-edge bg-surface text-accent-text transition-colors hover:border-button-hover-edge hover:bg-lilac-soft",
} as const;

/**
 * A button that is only an icon. `label` is what screen readers say; add `title` for a tooltip.
 * Sizes: sm 32px, md 36, lg 40. `className` is for layout only (margin, placement).
 */
export function IconButton({
  label,
  size = "md",
  shape = "square",
  tone = "plain",
  type = "button",
  className,
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & {
  label: string;
  size?: keyof typeof SIZES;
  shape?: keyof typeof SHAPES;
  tone?: keyof typeof TONES;
}) {
  const classes = `grid ${SIZES[size]} shrink-0 place-items-center ${SHAPES[shape]} ${TONES[tone]} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-40`;
  return <button type={type} aria-label={label} className={className ? `${classes} ${className}` : classes} {...props} />;
}
