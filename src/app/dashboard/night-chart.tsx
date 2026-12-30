import { Pill } from "@/components/ui/status";

// What the night cards with bars share: Earnings, Visitors and the admin's Support received.

/** "+12%" against the range before. */
export function Change({ current, previous }: { current: number; previous: number }) {
  if (current === 0 && previous === 0) return null;
  if (previous === 0) return <Pill tone="accent">New</Pill>;
  const pct = Math.round(((current - previous) / previous) * 100);
  const up = pct >= 0;
  return <Pill tone={up ? "accent" : "quiet"}>{up ? "+" : ""}{pct.toLocaleString("en-US")}%</Pill>;
}

/** A smaller number beside the big one, with its name under it. */
export function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-xl font-semibold leading-none tracking-heading tabular-nums">{value}</p>
      <p className="mt-1.5 text-xs text-muted">{label}</p>
    </div>
  );
}

/** The button around one bar: as high as the chart, so a low bar is easy to reach. */
export const BAR = "group flex h-full flex-1 cursor-default items-end rounded-sm";

/** The bar itself. One with nothing in it is a stub 4px high. */
export const barClass = ({ filled, picked }: { filled: boolean; picked: boolean }) =>
  `bar-grow block w-full rounded-sm transition-colors ${
    filled ? (picked ? "bg-ink" : "bg-fuel group-hover:bg-ink") : picked ? "bg-muted" : "bg-tile-active"
  }`;
