import type { ComponentProps } from "react";

const SIZES = { sm: "size-9 rounded-lg", lg: "size-12 rounded-xl" } as const;
const TONES = {
  soft: "bg-lilac-soft text-accent-text",
  strong: "bg-lilac text-ink",
  /** Gray, for something that is off or missing. */
  quiet: "bg-tile text-muted",
} as const;

/**
 * The square behind an icon: "sm" (36px) in a row of text, with a 16px icon, or "lg" (48px) on its own, with a 20px
 * one. The icon is the child, a `SolidGlyph`. Decorative, so screen readers skip it. `className` is for layout only.
 */
export function IconTile({
  size,
  tone,
  className = "",
  ...props
}: ComponentProps<"span"> & { size: keyof typeof SIZES; tone: keyof typeof TONES }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${SIZES[size]} ${TONES[tone]} ${className}`.trimEnd()} {...props} />
  );
}
