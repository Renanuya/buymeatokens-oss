import type { ComponentProps } from "react";

const SIZES = { sm: "size-9 rounded-[10px]", lg: "size-12 rounded-[14px]" } as const;
const TONES = { soft: "bg-lilac-soft text-accent-text", strong: "bg-lilac text-ink" } as const;

/**
 * The lilac square behind an icon: "sm" (36px) in a row of text, "lg" (48px) on its own. The icon is the child, a
 * filled `SolidGlyph` in new work. Decorative, so screen readers skip it. `className` is for layout only.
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
