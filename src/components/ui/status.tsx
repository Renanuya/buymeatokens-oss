import type { ComponentProps } from "react";

const DOTS = { on: "bg-dot-on", warning: "bg-dot-warning", off: "bg-dot-off" } as const;

/**
 * The colored dot of a connection. It is hidden from screen readers and color alone says too little, so always write
 * the state next to it. `className` is for layout only.
 */
export function Status({
  state,
  className = "",
  ...props
}: Omit<ComponentProps<"span">, "children"> & { state: keyof typeof DOTS }) {
  return <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${DOTS[state]} ${className}`.trimEnd()} {...props} />;
}

const TONES = { accent: "bg-lilac-soft text-accent-text", quiet: "bg-tile text-muted" } as const;

/** A small rounded label beside a title or a number. `className` is for layout only. */
export function Pill({ tone, className = "", ...props }: ComponentProps<"span"> & { tone: keyof typeof TONES }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-2xs font-semibold tabular-nums ${TONES[tone]} ${className}`.trimEnd()} {...props} />
  );
}

const STATES = {
  good: "bg-success-surface text-success-strong",
  warning: "bg-warning-surface text-warning-text",
  danger: "bg-danger-surface text-danger-text",
  accent: "bg-lilac-soft text-accent-text",
  quiet: "bg-tile text-muted",
} as const;

/** Where a row of a table stands, in a word or two on its own colour. `className` is for layout only. */
export function StateTag({ state, className = "", children, ...props }: ComponentProps<"span"> & { state: keyof typeof STATES }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${STATES[state]} ${className}`.trimEnd()} {...props}>
      {state !== "quiet" && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
