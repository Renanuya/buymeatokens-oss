import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { EmptyState } from "@/components/empty-state";
import { Glyph, type GlyphName } from "@/components/glyph";
import { GitHubIcon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { Reveal } from "@/components/reveal";
import { ShareButtons, ThreadsIcon } from "@/components/share-buttons";
import { SocialIcon } from "@/components/social-icons";
import { Card, CardHead } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { Pill } from "@/components/ui/status";
import { TabLinks } from "@/components/ui/tab-links";
import { appUrl } from "@/lib/config";
import { first, formatUsd } from "@/lib/format";
import { pageMode } from "@/lib/page-mode";
import { ANALYTICS_RANGES, pageAnalytics, visitorsSince, type AnalyticsRange, type FunnelTotals, type SourceStats } from "@/lib/page-visits";
import { requireCreator } from "@/lib/session";
import { sourceLabel, type SourceKey } from "@/lib/visit-source";
import { ShareLinks } from "./share-links";
import { VisitsCard } from "./visits-card";

export const metadata: Metadata = { title: "Analytics" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SOURCES_SHOWN = 8;
const count = (n: number) => n.toLocaleString("en-US");
const percent = (part: number, whole: number) => {
  if (whole <= 0) return null;
  const p = (part / whole) * 100;
  return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
};

export default async function AnalyticsPage({ searchParams }: Props) {
  const user = await requireCreator();
  const asked = first((await searchParams).range);
  const range: AnalyticsRange = ANALYTICS_RANGES.find((r) => r.key === asked)?.key ?? "30d";
  const data = await pageAnalytics(user.id, pageMode(user), range);
  // An empty range isn't an empty page: only a creator who never had a visitor is told so.
  const quiet = data.sources.length === 0 && (await visitorsSince(user.id, 0)) > 0;

  const base = appUrl();
  const host = new URL(base).host;
  const pageUrl = `${base}/${user.username}`;

  return (
    <div className="space-y-4">
      <Reveal className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">Analytics</p>
          <h1 className="display mt-2 text-[clamp(2.25rem,4vw,3.25rem)]">Who visits your page.</h1>
        </div>
        <TabLinks
          label="Range"
          scroll={false}
          className="shrink-0"
          items={ANALYTICS_RANGES.map((r) => ({
            href: r.key === "30d" ? "/dashboard/analytics" : `/dashboard/analytics?range=${r.key}`,
            label: r.label,
            current: r.key === range,
          }))}
        />
      </Reveal>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Reveal delay={60} className="lg:col-span-7">
          <VisitsCard key={range} range={range} buckets={data.buckets} totals={data.totals} previous={data.previous} />
        </Reveal>
        <Reveal delay={90} className="lg:col-span-5">
          <Funnel totals={data.totals} converted={data.converted} previous={data.previous} previousConverted={data.previousConverted} />
        </Reveal>

        <Reveal delay={120} className="lg:col-span-7">
          <Sources
            sources={data.sources}
            pageUrl={pageUrl}
            emptyTitle={quiet ? `No visits in the last ${ANALYTICS_RANGES.find((r) => r.key === range)!.label}` : "No visits yet"}
          />
        </Reveal>
        <Reveal delay={150} className="lg:col-span-5">
          <Card inset="standard" className="h-full">
            <CardHead title="Share links" />
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Posting your page somewhere? Use the link for that place, and its visits show up here under its name.
              Your README badge and share buttons already do this.
            </p>
            <ShareLinks pageUrl={pageUrl} display={`${host}/${user.username}`} />
          </Card>
        </Reveal>
      </div>
    </div>
  );
}

/** A thin track with an iris fill that grows in from the left. */
function Bar({ share, delay = 0, className = "h-2 bg-tile" }: { share: number; delay?: number; className?: string }) {
  return (
    <span aria-hidden className={`block overflow-hidden rounded-full ${className}`}>
      <span
        className="bar-grow-x block h-full rounded-full bg-chart-fill"
        style={{ width: `${Math.min(100, Math.max(share > 0 ? 2 : 0, share * 100))}%`, animationDelay: `${delay}ms` } as CSSProperties}
      />
    </span>
  );
}

/** Visitors, then the ones who pressed a support button, then the ones whose payment came through. */
function Funnel({ totals, converted, previous, previousConverted }: {
  totals: FunnelTotals;
  /** Visitors who supported. `totals.supported` also has the support without a counted visit. */
  converted: number;
  previous: FunnelTotals;
  previousConverted: number;
}) {
  const rate = totals.visitors > 0 ? converted / totals.visitors : null;
  const before = previous.visitors > 0 ? previousConverted / previous.visitors : null;
  const unmatched = totals.supported - converted;
  // `reached` is the part of the visitors behind the percentage and the bar.
  const steps: { icon: GlyphName; label: string; value: number; reached: number; note?: string }[] = [
    { icon: "users", label: "Visitors", value: totals.visitors, reached: totals.visitors },
    { icon: "heart", label: "Started support", value: totals.starts, reached: Math.min(totals.starts, totals.visitors) },
    { icon: "check", label: "Supported", value: totals.supported, reached: converted, note: totals.cents > 0 ? formatUsd(totals.cents) : undefined },
  ];
  return (
    <Card inset="standard" className="flex h-full flex-col">
      <CardHead title="Conversion">
        {rate !== null && before !== null && (rate > 0 || before > 0) && (
          <Pill tone={rate >= before ? "accent" : "quiet"}>
            {rate >= before ? "+" : ""}
            {((rate - before) * 100).toFixed(1)} pts
          </Pill>
        )}
      </CardHead>
      <p className="mt-4 flex items-baseline gap-3">
        <span className="font-display text-5xl font-semibold tracking-[-0.05em] tabular-nums">
          {rate === null ? "–" : percent(converted, totals.visitors)}
        </span>
        <span className="text-sm text-muted">of visitors supported you</span>
      </p>
      <ol className="mt-auto space-y-4 pt-6">
        {steps.map((step, i) => (
          <li key={step.label}>
            <div className="flex items-center gap-3">
              <IconTile size="sm" tone="soft">
                <Glyph name={step.icon} className="size-4" strokeWidth={2} />
              </IconTile>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-5">{step.label}</span>
                {step.note && <span className="block text-xs font-medium text-muted">{step.note}</span>}
              </span>
              {i > 0 && totals.visitors > 0 && (
                <span className="w-9 text-right text-xs tabular-nums text-muted">{percent(step.reached, totals.visitors)}</span>
              )}
              <span className="min-w-12 whitespace-nowrap text-right font-display text-lg font-semibold tracking-[-0.03em] tabular-nums">
                {count(step.value)}
              </span>
            </div>
            <Bar share={totals.visitors > 0 ? step.reached / totals.visitors : 0} delay={200 + i * 120} className="ml-12 mt-2 h-1.5 bg-tile" />
          </li>
        ))}
      </ol>
      {unmatched > 0 && (
        <p className="ml-12 mt-2 text-xs text-muted">
          {count(unmatched)} not in the percentage: repeat support or no counted visit.
        </p>
      )}
    </Card>
  );
}

function SourceIcon({ source }: { source: SourceKey }) {
  const brand = "size-4";
  const icon =
    source === "github" ? (
      <GitHubIcon className={brand} />
    ) : source === "x" || source === "linkedin" || source === "discord" || source === "youtube" ? (
      <SocialIcon network={source} className={brand} />
    ) : source === "threads" ? (
      <ThreadsIcon className={brand} />
    ) : source === "buymeatokens" ? (
      <LogoMark className="size-4" />
    ) : (
      <Glyph
        className="size-4"
        name={
          ({
            badge: "badge-check",
            wall: "users",
            reddit: "message",
            hackernews: "trending",
            search: "search",
            ai: "sparkles",
            site: "link",
            tag: "tag",
            direct: "arrow-up-right",
            unknown: "info",
          } as Record<string, GlyphName>)[source] ?? "link"
        }
      />
    );
  return (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink sm:size-8">
      {icon}
    </span>
  );
}

// Phones drop the Started column so the source names have room.
const COLUMNS = "grid grid-cols-[minmax(0,1fr)_3rem_4.25rem] gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_4.5rem]";

function SourceRow({ row, max, index }: { row: SourceStats; max: number; index: number }) {
  const label = sourceLabel(row);
  return (
    <li className={`${COLUMNS} items-center py-1.5`}>
      <div className="relative flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1.5 sm:gap-3 sm:px-2">
        <span
          aria-hidden
          className="bar-grow-x absolute inset-y-0 left-0 rounded-xl bg-lilac-soft"
          style={{ width: `${max > 0 ? Math.max(row.visitors > 0 ? 4 : 0, (row.visitors / max) * 100) : 0}%`, animationDelay: `${150 + index * 60}ms` }}
        />
        <span className="relative">
          <SourceIcon source={row.source} />
        </span>
        <span className="relative min-w-0 truncate text-[13px] font-semibold sm:text-sm" title={label}>
          {label}
        </span>
      </div>
      <span className="text-right text-sm font-semibold tabular-nums">{count(row.visitors)}</span>
      <span className="hidden text-right text-sm tabular-nums text-muted sm:block">{count(row.starts)}</span>
      <span className="text-right text-sm tabular-nums text-muted" title={row.cents > 0 ? formatUsd(row.cents) : undefined}>
        {row.supported > 0 ? <span className="font-semibold text-accent-text">{count(row.supported)}</span> : 0}
      </span>
    </li>
  );
}

function Sources({ sources, pageUrl, emptyTitle }: { sources: SourceStats[]; pageUrl: string; emptyTitle: string }) {
  const max = Math.max(0, ...sources.map((s) => s.visitors));
  const shown = sources.slice(0, SOURCES_SHOWN);
  const more = sources.slice(SOURCES_SHOWN);
  const head = "text-right text-xs font-medium text-muted";
  return (
    <Card inset="standard" className="h-full">
      <CardHead title="Where visitors come from" />
      {sources.length === 0 ? (
        <EmptyState
          variant="inline"
          icon={<Glyph name="chart" strokeWidth={2} className="size-5" />}
          title={emptyTitle}
          hint="Share your page or add the README badge. Each visit shows up here within a minute, with where it came from."
        >
          <ShareButtons url={pageUrl} className="mt-5 w-full max-w-sm" />
        </EmptyState>
      ) : (
        <>
          <div className={`${COLUMNS} mt-5 border-b border-line pb-2`}>
            <span className="px-1.5 text-xs font-medium text-muted sm:px-2">Source</span>
            <span className={head}>Visitors</span>
            <span className={`${head} hidden sm:block`}>Started</span>
            <span className={head}>Supported</span>
          </div>
          <ul className="mt-1.5">
            {shown.map((row, i) => (
              <SourceRow key={`${row.source}:${row.detail}`} row={row} max={max} index={i} />
            ))}
          </ul>
          {more.length > 0 && (
            <details className="group">
              <summary className="mt-1 flex cursor-pointer list-none items-center gap-1.5 px-2 py-2 text-sm font-semibold text-muted transition hover:text-ink [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {more.length} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
                <Glyph name="chevron-down" className="size-4 transition group-open:rotate-180" />
              </summary>
              <ul>
                {more.map((row, i) => (
                  <SourceRow key={`${row.source}:${row.detail}`} row={row} max={max} index={i} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Card>
  );
}
