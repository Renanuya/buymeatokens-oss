// The lists of the roadmap page (src/app/roadmap). The data comes from GitHub issues (src/lib/roadmap.ts).

import type { ReactNode } from "react";
import { ArrowUpRight, CheckDot } from "@/components/icons";
import { SolidGlyph } from "@/components/glyph";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { headingClass } from "@/components/ui/heading";
import { IconTile } from "@/components/ui/icon-tile";
import { Pill } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { SOURCE_URL } from "@/lib/config";
import { areaLabel, KIND_LABELS, type Milestone, type RoadmapGroup, type RoadmapItem } from "@/lib/roadmap";

/** Rows a group starts with; the rest is behind "Show more". */
const SHOWN = 10;

export const external = (href: string) => (href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {});

const issueUrl = (item: RoadmapItem) => `${SOURCE_URL}/issues/${item.number}`;

function day(at: number): string {
  const date = new Date(at);
  const thisYear = date.getUTCFullYear() === new Date().getUTCFullYear();
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: thisYear ? undefined : "numeric", timeZone: "UTC" });
}

/**
 * Keep the metadata together under a narrow title. The desktop date column also fits a previous year. Its lines are 24px,
 * the height of the pull request's link, so rows with and without one are equally tall.
 */
function Details({ item, showKind }: { item: RoadmapItem; showKind: boolean }) {
  // Without a type label nobody has said what it is, so the row doesn't either.
  const kind = item.kind === "improvement" ? "" : KIND_LABELS[item.kind];
  const area = item.areas[0] === "other" ? "" : areaLabel(item.areas[0]);
  return (
    <span className="flex max-w-full shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-note leading-6 text-muted">
      {showKind && <span className={kind ? "lg:w-14" : "hidden lg:block lg:w-14"}>{kind}</span>}
      <span className={area ? "lg:w-24" : "hidden lg:block lg:w-24"}>{area}</span>
      <span className="whitespace-nowrap tabular-nums lg:w-20 lg:text-right">
        {item.pull ? (
          <TextLink look="quiet" href={`${SOURCE_URL}/pull/${item.pull}`} {...external(SOURCE_URL)} aria-label={`Pull request ${item.pull}`} className="relative z-10 inline-flex min-h-6 items-center">
            PR #{item.pull}
          </TextLink>
        ) : (
          `#${item.number}`
        )}
      </span>
      <time dateTime={new Date(item.at).toISOString().slice(0, 10)} className="whitespace-nowrap tabular-nums lg:w-24 lg:text-right">
        <span className="sr-only">{item.stage === "shipped" ? "Shipped " : "Added "}</span>
        {day(item.at)}
      </time>
    </span>
  );
}

const ROW = "flex items-center gap-3 px-4 py-4 transition-colors hover:bg-tile motion-reduce:transition-none sm:px-5";
const CONTENT = "flex min-w-0 flex-1 flex-col gap-x-6 gap-y-0.5 lg:flex-row lg:items-center lg:justify-between";
const MARKER = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";
const SUMMARY = `focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${MARKER}`;

function Row({ item, showKind }: { item: RoadmapItem; showKind: boolean }) {
  return (
    <li className={`group/issue relative ${ROW}`}>
      <div className={CONTENT}>
        {/* The issue link covers the row. Its pull request keeps its own focus and pointer target above it. */}
        <a href={issueUrl(item)} {...external(SOURCE_URL)} className="min-w-0 text-lead font-semibold leading-snug text-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
          {item.title}
        </a>
        <Details item={item} showKind={showKind} />
      </div>
      <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors group-hover/issue:text-ink motion-reduce:transition-none" />
    </li>
  );
}

function MilestoneMore({ item, milestone }: { item: RoadmapItem; milestone: Milestone }) {
  const links = [...milestone.links, { href: issueUrl(item), label: "Follow it on GitHub" }];
  return (
    <div className="px-4 pb-5 pt-1 sm:px-5 sm:pl-17">
      {milestone.summary && <p className="max-w-2xl text-sm leading-relaxed text-muted">{milestone.summary}</p>}
      {milestone.tasks.length > 0 && (
        <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {milestone.tasks.map((task, index) => (
            <li key={index} className="flex gap-2 text-sm">
              <CheckDot on={task.done} className="mt-0.5 size-4" />
              <span>
                <span className="font-medium">{task.title}</span>
                {task.done && <span className="sr-only"> (done)</span>}
                {task.detail && <span className="block text-note text-muted">{task.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {milestone.periods.length > 0 && <p className="mt-4 text-note text-muted">{milestone.periods.join(", ")}</p>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {links.map((link) => (
          <TextLink key={link.href} look="arrow" href={link.href} {...external(link.href)}>
            {link.label} <ArrowUpRight />
          </TextLink>
        ))}
      </div>
    </div>
  );
}

/** A big milestone: one row like the others, with an icon, that opens to its summary and parts. */
function MilestoneRow({ item, milestone, showKind }: { item: RoadmapItem; milestone: Milestone; showKind: boolean }) {
  return (
    <li>
      <details className="roadmap-details group/milestone">
        <summary className={`${ROW} ${SUMMARY}`}>
          <IconTile size="sm" tone="soft" className="shrink-0 big-text:hidden">
            <SolidGlyph name="flag" />
          </IconTile>
          <span className={CONTENT}>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-lead font-semibold leading-snug">
              {item.title}
              {milestone.first && item.stage !== "shipped" && <Pill tone="accent">Next up</Pill>}
            </span>
            <Details item={item} showKind={showKind} />
          </span>
          <SolidGlyph name="chevron-down" className="size-4 shrink-0 text-muted transition-transform duration-200 group-open/milestone:rotate-180 motion-reduce:transition-none" />
        </summary>
        <MilestoneMore item={item} milestone={milestone} />
      </details>
    </li>
  );
}

function Rows({ items, showKind, label }: { items: RoadmapItem[]; showKind: boolean; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-line">
      {items.map((item) =>
        item.milestone ? (
          <MilestoneRow key={item.number} item={item} milestone={item.milestone} showKind={showKind} />
        ) : (
          <Row key={item.number} item={item} showKind={showKind} />
        ),
      )}
    </ul>
  );
}

function GroupCard({ group, showKind }: { group: RoadmapGroup; showKind: boolean }) {
  // Never a "Show 1 more": one extra row takes no more room than the button.
  const shown = group.items.length > SHOWN + 1 ? group.items.slice(0, SHOWN) : group.items;
  const rest = group.items.slice(shown.length);
  return (
    <Card inset="none" className="mt-3 overflow-hidden">
      <Rows items={shown} showKind={showKind} label={group.title} />
      {rest.length > 0 && (
        // Keep the disclosure above the added rows so focus stays in view even for a long month.
        <details className="roadmap-details group/more border-t border-line">
          <summary className={`${buttonClass("secondary", "sm")} mx-auto my-4 flex w-fit ${MARKER}`}>
            <span className="group-open/more:hidden">Show {rest.length} more</span>
            <span className="hidden group-open/more:inline">Show fewer</span>
            <SolidGlyph name="chevron-down" className="size-3 transition-transform duration-200 group-open/more:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="border-t border-line">
            <Rows items={rest} showKind={showKind} label={`More ${group.title.toLowerCase()}`} />
          </div>
        </details>
      )}
    </Card>
  );
}

function GroupHead({ title, count, children }: { title: string; count: number; children?: ReactNode }) {
  return (
    <h2 className="flex flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
      <span className={headingClass("card")}>{title}</span>
      <span className="text-sm font-medium tabular-nums text-muted">{count}</span>
      {children}
    </h2>
  );
}

/** The groups of one tab. `showKind` is for groups that mix features and fixes, like a month. */
export function RoadmapGroups({ groups, showKind }: { groups: RoadmapGroup[]; showKind: boolean }) {
  return (
    <div className="mt-6 space-y-8">
      {groups.map((group) =>
        group.folded ? (
          <details key={group.title} className="roadmap-details group/fold">
            <summary className={`-my-2.5 py-2.5 ${SUMMARY}`}>
              <GroupHead title={group.title} count={group.items.length}>
                <SolidGlyph name="chevron-down" className="size-3 text-muted transition-transform duration-200 group-open/fold:rotate-180 motion-reduce:transition-none" />
              </GroupHead>
            </summary>
            <GroupCard group={group} showKind={showKind} />
          </details>
        ) : (
          <section key={group.title}>
            <GroupHead title={group.title} count={group.items.length} />
            <GroupCard group={group} showKind={showKind} />
          </section>
        ),
      )}
    </div>
  );
}
