"use client";

import { useId, useState } from "react";
import { ChartAxis, isLabelledDay } from "@/app/dashboard/chart-axis";
import { moveBarFocus } from "@/app/dashboard/chart-keys";
import type { OverviewPoint } from "@/lib/admin-panel";
import { formatUsd } from "@/lib/format";
import type { AnalyticsRange } from "@/lib/page-visits";

const LINES = 4;

/** The top of the scale: a round amount in cents that four equal steps lead to. */
export function scaleTop(cents: number): number {
  const step = Math.max(cents, 400) / LINES;
  const size = 10 ** Math.floor(Math.log10(step));
  return LINES * size * [1, 2, 2.5, 5, 10].find((n) => n * size >= step)!;
}

// Dates are UTC on both server and browser, so the labels render the same in both.
const date = (ms: number, options: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

/**
 * Support over a range as a line, with the range before as a dotted one. Every day or month is a stop: the pointer or
 * the arrow keys show its amounts.
 */
export function SupportChart({ range, points }: { range: AnalyticsRange; points: OverviewPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const summary = useId();
  const monthly = range === "12m";
  const top = scaleTop(Math.max(...points.flatMap((p) => [p.now, p.before])));
  const x = (i: number) => ((i + 0.5) / points.length) * 100;
  const y = (cents: number) => 100 - (cents / top) * 100;
  const path = (key: "now" | "before") => points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p[key])}`).join("");
  const label = (p: OverviewPoint) => date(p.start, monthly ? { month: "long", year: "numeric" } : { month: "short", day: "numeric" });
  const last = points.length - 1;
  const at = hover ?? focused;
  const shown = at === null ? undefined : points[at];
  const axis = points.map((p, i) =>
    monthly ? date(p.start, { month: "short" })
      : i === last ? "Today"
      : range === "7d" ? date(p.start, { weekday: "short" })
      : isLabelledDay(i) ? date(p.start, { month: "short", day: "numeric" }) : null);
  return (
    <figure>
      <figcaption id={summary} className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-0.5 w-4 bg-chart-fill" />This period</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-dotted border-field-hover-edge" />Period before</span>
      </figcaption>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div aria-hidden className="relative h-48 w-11 text-right text-xs tabular-nums text-muted lg:h-60">
          {Array.from({ length: LINES + 1 }, (_, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / LINES) * 100}%` }}>{formatUsd(top - (top / LINES) * i)}</span>
          ))}
        </div>
        <div className="relative h-48 lg:h-60">
          {Array.from({ length: LINES + 1 }, (_, i) => (
            <span key={i} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: `${(i / LINES) * 100}%` }} />
          ))}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <path d={`${path("now")}L${x(last)} 100L${x(0)} 100Z`} className="fill-chart-fill opacity-10" />
            <path d={path("before")} fill="none" strokeWidth="2" strokeDasharray="0.1 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-field-hover-edge" />
            <path d={path("now")} fill="none" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-chart-fill" />
          </svg>
          {at !== null && <span aria-hidden className="absolute inset-y-0 w-px bg-field-edge" style={{ left: `${x(at)}%` }} />}
          <span aria-hidden className="absolute size-2.5 -translate-1/2 rounded-full bg-chart-fill ring-2 ring-surface" style={{ left: `${x(at ?? last)}%`, top: `${y(points[at ?? last].now)}%` }} />
          <div role="group" aria-label={`Support per ${monthly ? "month" : "day"}`} aria-describedby={summary} className="absolute inset-0 flex" onMouseLeave={() => setHover(null)} onKeyDown={moveBarFocus}>
            {points.map((p, i) => (
              <button
                key={p.start}
                type="button"
                tabIndex={i === Math.min(active, last) ? 0 : -1}
                aria-label={`${label(p)}: ${formatUsd(p.now)}, ${formatUsd(p.before)} the period before`}
                onMouseEnter={() => setHover(i)}
                onFocus={(event) => {
                  setActive(i);
                  // Keyboard focus only: a click also focuses, and must keep behaving like hover.
                  if (!event.currentTarget.matches(":focus-visible")) return setFocused(null);
                  setFocused(i);
                  setHover(null);
                }}
                onBlur={() => setFocused(null)}
                className="h-full min-w-0 flex-1 cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-focus"
              />
            ))}
          </div>
          {shown && at !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-xl bg-surface px-3 py-2 text-sm shadow-menu outline-1 outline-line"
              // Beside the line, on the side with room.
              style={at < points.length / 2 ? { left: `calc(${x(at)}% + 12px)` } : { right: `calc(${100 - x(at)}% + 12px)` }}
            >
              <p className="text-muted">{label(shown)}</p>
              <p className="mt-0.5 font-semibold tabular-nums">{formatUsd(shown.now)}</p>
              <p className="tabular-nums text-muted">{formatUsd(shown.before)} before</p>
            </div>
          )}
        </div>
        <span />
        <div aria-hidden className="mt-2 flex text-xs text-muted"><ChartAxis labels={axis} edges={range === "30d"} /></div>
      </div>
    </figure>
  );
}
