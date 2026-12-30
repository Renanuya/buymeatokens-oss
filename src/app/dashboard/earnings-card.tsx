"use client";

import { useId, useState } from "react";
import type { Bucket, EarningsHistory } from "@/lib/donations";
import { formatTokens, formatUsd } from "@/lib/format";
import { Card, NightLabel, NightRing } from "@/components/ui/card";
import { TRACK, trackOption } from "@/components/ui/tab-links";
import { ChartAxis, isLabelledDay } from "./chart-axis";
import { moveBarFocus } from "./chart-keys";
import { BAR, barClass, Change, Figure } from "./night-chart";

type Range = "30d" | "12m";
const RANGES: { key: Range; label: string; size: number }[] = [
  { key: "30d", label: "30 days", size: 30 },
  { key: "12m", label: "12 months", size: 12 },
];

// Dates are UTC on both server and browser, so the labels render the same in both.
const dayLabel = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const monthShort = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

function total(buckets: Bucket[]) {
  return buckets.reduce((t, b) => ({ cents: t.cents + b.cents, units: t.units + b.units, count: t.count + b.count }), {
    cents: 0,
    units: 0,
    count: 0,
  });
}

/**
 * Night card like the landing page's: money received over the last 30 days or 12 months as bars, compared with
 * the range before. Hovering or focusing a bar shows that day or month; the bars are one Tab stop and the arrow
 * keys, Home and End move between them. The bottom row answers "this month, last month,
 * this year, all time" at a glance.
 */
export function EarningsCard({
  history,
  lifetime,
  now,
}: {
  history: EarningsHistory;
  lifetime: { cents: number; units: number; supporters: number };
  now: number;
}) {
  const [range, setRange] = useState<Range>("12m");
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const emptyId = useId();
  const size = RANGES.find((r) => r.key === range)!.size;
  const source = range === "30d" ? history.days : history.months;
  const buckets = source.slice(-size);
  const previous = source.slice(-size * 2, -size);
  const current = total(buckets);
  const before = total(previous);
  const max = Math.max(1, ...buckets.map((b) => b.cents));
  const label = (b: Bucket) => (range === "30d" ? dayLabel(b.start) : monthLabel(b.start));
  // The pointer wins while it is over a bar; when it leaves, the keyboard's bar comes back.
  const at = hover ?? focused;
  const shown = at === null ? current : buckets[at];
  const name = (b: Bucket) =>
    `${label(b)}: ${formatUsd(b.cents)}, ${formatTokens(b.units)} AI tokens, ${b.count.toLocaleString("en-US")} support ${b.count === 1 ? "payment" : "payments"}`;

  const months = history.months;
  const year = new Date(now).getUTCFullYear();
  const summary = [
    { label: "This month", cents: months[months.length - 1].cents },
    { label: "Last month", cents: months[months.length - 2].cents },
    { label: `In ${year}`, cents: total(months.filter((m) => new Date(m.start).getUTCFullYear() === year)).cents },
    { label: "All time", cents: lifetime.cents },
  ];

  return (
    <Card inset="standard" tone="night" className="flex-1 lg:flex lg:flex-col">
      <NightRing className="-bottom-40 -left-32 size-105" />
      <NightRing className="-bottom-56 -left-10 size-105" />

      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <NightLabel>Earnings</NightLabel>
        <div role="group" aria-label="Range" className={`flex rounded-panel sm:rounded-full ${TRACK}`}>
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => {
                setRange(r.key);
                setHover(null);
                setFocused(null);
                setActive(0);
              }}
              className={trackOption(range === r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* On phones the figures always have their own row: beside the amount, the bars would jump when a picked bar's
          shorter date makes room for them. */}
      <div className="relative mt-5 flex flex-col gap-x-8 gap-y-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="display text-heading tabular-nums">{formatUsd(shown.cents)}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            {at === null ? (
              <>
                Last {RANGES.find((r) => r.key === range)!.label}
                <Change current={current.cents} previous={before.cents} />
              </>
            ) : (
              <span className="font-semibold text-ink">{label(buckets[at])}</span>
            )}
          </p>
        </div>
        <div className="flex gap-7 pb-1">
          <Figure value={formatTokens(shown.units)} label="AI tokens" />
          <Figure value={shown.count.toLocaleString("en-US")} label={shown.count === 1 ? "Payment" : "Payments"} />
        </div>
      </div>

      <div className="relative mt-6 lg:mt-4 lg:flex lg:flex-1 lg:flex-col">
        <div
          key={range}
          className="flex h-32 items-end gap-1 lg:h-auto lg:min-h-16 lg:flex-1 max-xs:gap-0.5"
          role="group"
          aria-label={`Money received per ${range === "30d" ? "day" : "month"}`}
          aria-describedby={current.cents === 0 ? emptyId : undefined}
          onMouseLeave={() => setHover(null)}
          onKeyDown={moveBarFocus}
        >
          {buckets.map((b, i) => (
            <button
              key={b.start}
              type="button"
              tabIndex={i === active ? 0 : -1}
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
                className={barClass({ filled: b.cents > 0, picked: at === i })}
                style={{
                  height: b.cents > 0 ? `${Math.max(6, (b.cents / max) * 100)}%` : "4px",
                  animationDelay: `${120 + i * (range === "30d" ? 14 : 35)}ms`,
                }}
              />
            </button>
          ))}
        </div>
        <div aria-hidden className="mt-2 flex gap-1 text-2xs font-medium text-muted max-xs:gap-0.5">
          {range === "12m" ? (
            <ChartAxis sparse labels={buckets.map((b) => monthShort(b.start))} />
          ) : (
            <ChartAxis edges labels={buckets.map((b, i) => (!isLabelledDay(i) ? null : i === 29 ? "Today" : dayLabel(b.start)))} />
          )}
        </div>
        {current.cents === 0 && (
          <p id={emptyId} className="absolute inset-x-0 top-10 text-center text-sm text-muted">No support in this range yet</p>
        )}
      </div>

      <dl className="relative mt-6 grid grid-cols-2 gap-y-4 border-t border-line pt-5 sm:grid-cols-4 lg:mt-4 lg:pt-4">
        {summary.map((s) => (
          <div key={s.label}>
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className="mt-1 font-display text-lg font-semibold tracking-heading tabular-nums">{formatUsd(s.cents)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
