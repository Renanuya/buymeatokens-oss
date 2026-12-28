"use client";

import { useId, useState } from "react";
import { Change } from "@/app/dashboard/analytics/visits-card";
import { ChartAxis, isLabelledDay } from "@/app/dashboard/chart-axis";
import { moveBarFocus } from "@/app/dashboard/chart-keys";
import type { AdminOverview } from "@/lib/admin-panel";
import { formatUsd } from "@/lib/format";
import type { AnalyticsRange } from "@/lib/page-visits";

const RANGE_TEXT: Record<AnalyticsRange, string> = { "7d": "Last 7 days", "30d": "Last 30 days", "12m": "Last 12 months" };
const count = (n: number) => n.toLocaleString("en-US");
// Dates are UTC on both server and browser, so the labels render the same in both.
const date = (ms: number, options: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

/**
 * The night card of the dashboard, for the whole site: support per day (or month) as bars, compared with the range
 * before. Hovering or focusing a bar shows that day or month in every figure; the bars are one Tab stop and the arrow
 * keys, Home and End move between them.
 */
export function NumbersCard({ range, overview: { cents, payments, signups, visitors } }: {
  range: AnalyticsRange; overview: Pick<AdminOverview, "cents" | "payments" | "signups" | "visitors">;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const emptyId = useId();
  const monthly = range === "12m";
  const points = cents.points;
  const last = points.length - 1;
  const label = (i: number) => date(points[i].start, monthly ? { month: "short", year: "numeric" } : { month: "short", day: "numeric" });
  const at = hover ?? focused;
  const max = Math.max(1, ...points.map((p) => p.now));
  const figures = [
    { series: payments, label: "Payments" },
    { series: signups, label: "New accounts" },
    { series: visitors, label: "Page visitors" },
  ];
  const axis = points.map((p, i) =>
    monthly ? date(p.start, { month: "short" })
      : i === last ? "Today"
      : range === "7d" ? date(p.start, { weekday: "short" })
      : isLabelledDay(i) ? label(i) : null);
  return (
    <div className="card-inset relative flex h-full flex-col overflow-hidden rounded-panel bg-night text-white">
      <p className="eyebrow relative flex items-center gap-2 text-white/60">
        <span className="size-1.5 rounded-full bg-fuel" />
        Support received
      </p>
      <p className="display mt-5 text-5xl tabular-nums lg:text-6xl">{formatUsd(at === null ? cents.now : points[at].now)}</p>
      <p className="mt-2 flex min-h-5 items-center gap-2 text-sm text-white/55">
        {at === null ? <>{RANGE_TEXT[range]} <Change current={cents.now} previous={cents.before} /></> : <span className="font-semibold text-white">{label(at)}</span>}
      </p>

      <div className="relative mt-6 flex flex-1 flex-col">
        <div
          className="flex h-36 items-end gap-1 max-xs:gap-0.5 lg:h-auto lg:min-h-36 lg:flex-1"
          role="group"
          aria-label={`Support received per ${monthly ? "month" : "day"}`}
          aria-describedby={cents.now === 0 ? emptyId : undefined}
          onMouseLeave={() => setHover(null)}
          onKeyDown={moveBarFocus}
        >
          {points.map((p, i) => (
            <button
              key={p.start}
              type="button"
              tabIndex={i === Math.min(active, last) ? 0 : -1}
              onMouseEnter={() => setHover(i)}
              onFocus={(event) => {
                setActive(i);
                // Keyboard focus only: a click also focuses, and must keep behaving like hover.
                if (!event.currentTarget.matches(":focus-visible")) return setFocused(null);
                setFocused(i);
                setHover(null);
              }}
              onBlur={() => setFocused(null)}
              aria-label={`${label(i)}: ${formatUsd(p.now)}, ${figures.map((f) => `${count(f.series.points[i].now)} ${f.label.toLowerCase()}`).join(", ")}`}
              className="group flex h-full flex-1 cursor-default items-end rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuel"
            >
              <span
                className={`bar-grow block w-full rounded-sm transition-colors ${p.now > 0 ? (at === i ? "bg-white" : "bg-fuel") : at === i ? "bg-white/30" : "bg-white/10"}`}
                style={{ height: p.now > 0 ? `${Math.max(6, (p.now / max) * 100)}%` : "4px", animationDelay: `${120 + i * (points.length > 12 ? 14 : 35)}ms` }}
              />
            </button>
          ))}
        </div>
        <div aria-hidden className="mt-2 flex gap-1 text-2xs font-medium text-chart-label max-xs:gap-0.5">
          <ChartAxis labels={axis} edges={range === "30d"} />
        </div>
        {cents.now === 0 && <p id={emptyId} className="absolute inset-x-0 top-10 text-center text-sm text-chart-label">No support in this range yet</p>}
      </div>

      <dl className="relative mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col justify-between">
            <dt className="text-xs text-white/55">{figure.label}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-display text-xl font-semibold tracking-heading tabular-nums">{count(at === null ? figure.series.now : figure.series.points[at].now)}</span>
              {at === null && <Change current={figure.series.now} previous={figure.series.before} />}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
