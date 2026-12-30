import { Card, CardHead } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { SHOW_HN_CSV, SHOW_HN_MONTHS } from "@/lib/show-hn-data";

const TOP = 50;
const LINES = [0, 10, 20, 30, 40, 50];
/** The months that carry their number; the table in the post has all of them. */
const LABELLED = new Set(["2025-01", "2026-10", "2026-12"]);
const LAST = SHOW_HN_MONTHS[SHOW_HN_MONTHS.length - 1].month;

const ALT =
  "Bar chart of the share of Show HN projects with an AI co-author line, by month. It starts at 0% in January 2025, " +
  "reaches 13% in December 2025 and 33% in March 2026, stays between 27% and 35% until September, peaks at 45% in " +
  "October 2026, and is 43% in November and 33% in December, which is incomplete. Every number is in the table below.";

const monthName = (month: string, style: "long" | "narrow") =>
  new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-US", { month: style, timeZone: "UTC" });

/** The chart of the post about AI co-author lines on Show HN. The month that isn't over is striped. */
export function ShowHnChart() {
  return (
    <Card as="section" inset="standard" aria-label="Chart: AI co-author lines by month" className="mb-10">
      <CardHead title="Show HN projects with an AI co-author line" />
      <p className="mt-1 text-sm text-muted">Share of the GitHub projects we checked, by month of their post</p>
      <div role="img" aria-label={ALT} className="mt-8 grid pr-4 grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-muted">
        <div className="relative h-56 w-8 sm:h-72">
          {LINES.map((line) => (
            <span key={line} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(line / TOP) * 100}%` }}>{line}%</span>
          ))}
        </div>
        <div className="relative h-56 sm:h-72">
          {LINES.map((line) => (
            <span key={line} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(line / TOP) * 100}%` }} />
          ))}
          <div className="absolute inset-0 grid grid-cols-24 items-end gap-x-0.5 sm:gap-x-1">
            {SHOW_HN_MONTHS.map(({ month, projects, withLine }) => {
              const share = (withLine / projects) * 100;
              return (
                <span
                  key={month}
                  title={`${monthName(month, "long")} ${month.slice(0, 4)}: ${share.toFixed(1)}%${month === LAST ? " so far" : ""}`}
                  className="relative flex h-full items-end"
                >
                  <span
                    className={`w-full rounded-t-sm ${month === LAST ? "border border-b-0 border-chart-fill" : "bg-chart-fill"}`}
                    style={{
                      height: `${(share / TOP) * 100}%`,
                      ...(month === LAST && { backgroundImage: "repeating-linear-gradient(135deg, var(--color-chart-fill) 0 2px, transparent 2px 5px)" }),
                    }}
                  />
                  {LABELLED.has(month) && (
                    <span className={`absolute mb-1 text-xs font-semibold text-ink sm:text-sm ${month === LAST ? "left-0" : "left-1/2 -translate-x-1/2"}`} style={{ bottom: `${(share / TOP) * 100}%` }}>
                      {Math.round(share)}%
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
        <div className="col-start-2 mt-2 grid grid-cols-24 gap-x-0.5 text-center text-2xs sm:gap-x-1 sm:text-xs">
          {SHOW_HN_MONTHS.map(({ month }) => <span key={month}>{monthName(month, "narrow")}</span>)}
        </div>
        <div className="col-start-2 mt-1 grid grid-cols-2 font-semibold text-ink">
          <span>2025</span>
          <span>2026</span>
        </div>
      </div>
      <p className="mt-5 flex items-start gap-2 text-sm text-muted">
        <span
          aria-hidden
          className="mt-1 size-3 shrink-0 rounded-sm border border-chart-fill"
          style={{ backgroundImage: "repeating-linear-gradient(135deg, var(--color-chart-fill) 0 2px, transparent 2px 5px)" }}
        />
        December 2026 is incomplete: counted up to December 26.
      </p>
      <p className="mt-2 text-sm">
        <TextLink look="inline" href={SHOW_HN_CSV} download>Download the monthly numbers (CSV)</TextLink>
      </p>
    </Card>
  );
}
