"use client";

import { useId, useState } from "react";
import { Card, NightLabel, NightRing } from "@/components/ui/card";
import type { AnalyticsRange, FunnelTotals, VisitBucket } from "@/lib/page-visits";
import { ChartAxis, isLabelledDay } from "../chart-axis";
import { moveBarFocus } from "../chart-keys";
import { BAR, barClass, Change, Figure } from "../night-chart";

// Dates are UTC on both server and browser, so the labels render the same in both.
const dayLabel = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const weekday = (ms: number) => new Date(ms).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
const monthLabel = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const monthShort = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
const count = (n: number) => n.toLocaleString("en-US");

const RANGE_TEXT: Record<AnalyticsRange, string> = { "7d": "Last 7 days", "30d": "Last 30 days", "12m": "Last 12 months" };

/**
 * Night card like the Earnings card: visitors per day (or month) as bars, compared with the range before.
 * Hovering or focusing a bar shows that day or month; the bars are one Tab stop and the arrow keys, Home and End
 * move between them.
 */
export function VisitsCard({
  range,
  buckets,
  totals,
  previous,
}: {
  range: AnalyticsRange;
  buckets: VisitBucket[];
  totals: FunnelTotals;
  previous: FunnelTotals;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const emptyId = useId();
  const monthly = range === "12m";
  const label = (b: VisitBucket) => (monthly ? monthLabel(b.start) : dayLabel(b.start));
  // The range can change under a focused bar (browser Back), leaving an index past the end.
  // The pointer wins while it is over a bar; when it leaves, the keyboard's bar comes back.
  const at = hover ?? focused;
  const picked = at === null ? undefined : buckets[at];
  const shown = picked ?? totals;
  const name = (b: VisitBucket) =>
    `${label(b)}: ${count(b.visitors)} ${b.visitors === 1 ? "visitor" : "visitors"}, ${count(b.views)} ${b.views === 1 ? "page view" : "page views"}, ${count(b.starts)} started support`;
  const max = Math.max(1, ...buckets.map((b) => b.visitors));
  const axis = monthly
    ? buckets.map((b) => monthShort(b.start))
    : buckets.map((b, i) =>
        i === buckets.length - 1 ? "Today" : range === "7d" ? weekday(b.start) : isLabelledDay(i) ? dayLabel(b.start) : null,
      );

  return (
    <Card inset="standard" tone="night" className="h-full lg:flex lg:flex-col">
      <NightRing className="-bottom-40 -left-32 size-105" />
      <NightRing className="-bottom-56 -left-10 size-105" />

      <NightLabel>Visitors</NightLabel>

      {/* On phones the figures always have their own row: beside the amount, the bars would jump when a picked bar's
          shorter date makes room for them. */}
      <div className="relative mt-5 flex flex-col gap-x-8 gap-y-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="display text-heading tabular-nums">{count(shown.visitors)}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            {picked ? (
              <span className="font-semibold text-ink">{label(picked)}</span>
            ) : (
              <>
                {RANGE_TEXT[range]}
                <Change current={totals.visitors} previous={previous.visitors} />
              </>
            )}
          </p>
        </div>
        <div className="flex gap-7 pb-1">
          <Figure value={count(shown.views)} label={shown.views === 1 ? "Page view" : "Page views"} />
          <Figure value={count(shown.starts)} label="Started support" />
        </div>
      </div>

      <div className="relative mt-6 lg:flex lg:flex-1 lg:flex-col">
        <div
          key={range}
          className="flex h-32 items-end gap-1 lg:h-auto lg:min-h-32 lg:flex-1 max-xs:gap-0.5"
          role="group"
          aria-label={`Visitors per ${monthly ? "month" : "day"}`}
          aria-describedby={totals.visitors === 0 ? emptyId : undefined}
          onMouseLeave={() => setHover(null)}
          onKeyDown={moveBarFocus}
        >
          {buckets.map((b, i) => (
            <button
              key={b.start}
              type="button"
              tabIndex={i === Math.min(active, buckets.length - 1) ? 0 : -1}
              onMouseEnter={() => setHover(i)}
              onFocus={(e) => {
                setActive(i);
                // Keyboard focus only: a click also focuses, and must keep behaving like hover.
                if (!e.currentTarget.matches(":focus-visible")) return setFocused(null);
                setFocused(i);
                setHover(null);
              }}
              onBlur={() => setFocused(null)}
              aria-label={name(b)}
              title={name(b)}
              className={BAR}
            >
              <span
                className={barClass({ filled: b.visitors > 0, picked: at === i })}
                style={{
                  height: b.visitors > 0 ? `${Math.max(6, (b.visitors / max) * 100)}%` : "4px",
                  animationDelay: `${120 + i * (buckets.length > 12 ? 14 : 35)}ms`,
                }}
              />
            </button>
          ))}
        </div>
        <div aria-hidden className="mt-2 flex gap-1 text-2xs font-medium text-muted max-xs:gap-0.5">
          <ChartAxis labels={axis} edges={range === "30d"} sparse={monthly} />
        </div>
        {totals.visitors === 0 && (
          <p id={emptyId} className="absolute inset-x-0 top-10 text-center text-sm text-muted">No visits in this range yet</p>
        )}
      </div>
    </Card>
  );
}
