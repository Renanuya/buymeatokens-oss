import type { ComponentProps, ReactNode } from "react";

const INSETS = {
  standard: "card card-inset", // 20px, 24px from sm
  compact: "card card-compact", // 16px
  none: "card",
} as const;

/**
 * The white bordered box with 16px corners. `inset` is the space inside its edge; "none" is for content that runs
 * edge to edge, or that brings its own padding. `className` is for layout only (margin, height, the children's flow).
 */
export function Card({
  as,
  inset,
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: "div" | "section" | "details"; inset: keyof typeof INSETS }) {
  // The three tags take the same props here, so the div's types stand for all of them.
  const Tag = (as ?? "div") as "div";
  return <Tag className={`${INSETS[inset]} ${className}`.trimEnd()} {...props} />;
}

/** A card's title, with room on the right for a link or a pill (`children`). It wraps when they don't fit. */
export function CardHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{title}</h2>
      {children}
    </div>
  );
}
