import type { ComponentProps, ReactNode } from "react";
import { Heading } from "./heading";

const INSETS = {
  standard: "card-inset", // 20px, 24px from sm
  compact: "card-compact", // 16px
  none: "",
} as const;
const TONES = {
  plain: "card",
  /** Dark in both themes. What is inside takes its colours from .on-night (theme.css), so use the usual tokens. Its edge
      only shows in the dark theme, where the cards beside it have one. */
  night: "on-night relative overflow-hidden rounded-panel border border-transparent bg-night dark-theme:border-line",
} as const;

/**
 * The bordered box with 16px corners. `inset` is the space inside its edge; "none" is for content that runs edge to
 * edge, or that brings its own padding. `className` is for layout only (margin, height, the children's flow).
 */
export function Card({
  as,
  inset,
  tone = "plain",
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: "div" | "section" | "article" | "aside" | "details"; inset: keyof typeof INSETS; tone?: keyof typeof TONES }) {
  // The tags take the same props here, so the div's types stand for all of them.
  const Tag = (as ?? "div") as "div";
  return <Tag className={[TONES[tone], INSETS[inset], className].filter(Boolean).join(" ")} {...props} />;
}

/** A card's title, with room on the right for a link or a pill (`children`). It wraps when they don't fit. */
export function CardHead({ title, id, className = "", children }: { title: ReactNode; id?: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 ${className}`.trimEnd()}>
      <Heading size="card" id={id}>{title}</Heading>
      {children}
    </div>
  );
}

/** The quiet name of a night card, with its dot: fuel, or gray while there is nothing to show. */
export function NightLabel({ on = true, children }: { on?: boolean; children: ReactNode }) {
  return (
    <p className="eyebrow relative flex items-center gap-2">
      <span className={`size-1.5 rounded-full ${on ? "bg-fuel" : "bg-muted"}`} />
      {children}
    </p>
  );
}

/** The faint ring in the corner of a night card. `className` places it and gives its size. */
export function NightRing({ className }: { className: string }) {
  return <span aria-hidden className={`pointer-events-none absolute rounded-full border border-line ${className}`} />;
}
