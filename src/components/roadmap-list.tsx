// The lists of the roadmap page (src/app/roadmap). The data comes from GitHub issues (src/lib/roadmap.ts).

import type { ReactNode } from "react";
import { ArrowUpRight } from "@/components/icons";
import { SolidGlyph } from "@/components/glyph";
import { Card } from "@/components/ui/card";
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

/** What it is, where it belongs, its pull request or number, and the date. One muted line on a phone, columns beside the title from md. */
function Details({ item, showKind }: { item: RoadmapItem; showKind: boolean }) {
  // Without a type label nobody has said what it is, so the row doesn't either.
  const kind = item.kind === "improvement" ? "" : KIND_LABELS[item.kind];
  const area = item.areas[0] === "other" ? "" : areaLabel(item.areas[0]);
  return (
    <span className="flex shrink-0 flex-wrap items-baseline gap-x-3 text-note text-muted">
      {showKind && <span className={kind ? "md:w-14" : "hidden md:block md:w-14"}>{kind}</span>}
      <span className={area ? "md:w-24" : "hidden md:block md:w-24"}>{area}</span>
      <span className="tabular-nums md:w-16 md:text-right">
        {item.pull ? (
          <a href={`${SOURCE_URL}/pull/${item.pull}`} {...external(SOURCE_URL)} aria-label={`Pull request ${item.pull}`} className="relative z-10 transition hover:text-ink hover:underline">
            PR #{item.pull}
          </a>
        ) : (
          `#${item.number}`
        )}
      </span>
      <time dateTime={new Date(item.at).toISOString().slice(0, 10)} className="whitespace-nowrap tabular-nums md:w-14 md:text-right">
        <span className="sr-only">{item.stage === "shipped" ? "Shipped " : "Added "}</span>
        {day(item.at)}
      </time>
    </span>
  );
}

function Row({ item, showKind }: { item: RoadmapItem; showKind: boolean }) {
  return (
    <li className={`relative flex flex-col gap-x-6 gap-y-1 px-5 py-3 transition hover:bg-tile md:flex-row md:items-baseline md:justify-between ${showKind ? "md:pr-11" : ""}`}>
      {/* In a month, room for the plus of the milestones above keeps the columns in line. */}
      {/* The link covers the row; the pull request's own link lies above it. */}
      <a href={issueUrl(item)} {...external(SOURCE_URL)} className="min-w-0 text-sm font-medium text-ink after:absolute after:inset-0">
        {item.title}
      </a>
      <Details item={item} showKind={showKind} />
    </li>
  );
}

function MilestoneMore({ item, milestone }: { item: RoadmapItem; milestone: Milestone }) {
  const links = [...milestone.links, { href: issueUrl(item), label: "Follow it on GitHub" }];
  return (
    <div className="px-5 pb-5 md:pl-17">
      {milestone.summary && <p className="max-w-2xl text-sm leading-relaxed text-muted">{milestone.summary}</p>}
      {milestone.tasks.length > 0 && (
        <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {milestone.tasks.map((task, index) => (
            <li key={index} className="flex gap-2.5 text-sm">
              <span aria-hidden className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${task.done ? "bg-primary text-on-primary" : "bg-track"}`}>
                {task.done && <SolidGlyph name="check" className="size-2" />}
              </span>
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
            {link.label} <ArrowUpRight className="size-3" />
          </TextLink>
        ))}
      </div>
    </div>
  );
}

const SUMMARY = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

function Toggle() {
  return <SolidGlyph name="plus" className="size-3 shrink-0 text-muted transition group-open:rotate-45" />;
}

/** A big milestone: one row like the others, with an icon, that opens to its summary and parts. */
function MilestoneRow({ item, milestone, showKind }: { item: RoadmapItem; milestone: Milestone; showKind: boolean }) {
  return (
    <li>
      <details className="group">
        <summary className={`flex items-center gap-3 px-5 py-3 transition hover:bg-tile ${SUMMARY}`}>
          <IconTile size="sm" tone="soft">
            <SolidGlyph name="flag" className="size-4" />
          </IconTile>
          <span className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-1 md:flex-row md:items-baseline md:justify-between">
            <span className="min-w-0 text-sm font-semibold">
              {item.title}
              {milestone.first && item.stage !== "shipped" && <Pill tone="accent" className="ml-2 whitespace-nowrap">Next up</Pill>}
            </span>
            <Details item={item} showKind={showKind} />
          </span>
          <Toggle />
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
        // Opened, the button moves under the rows it added.
        <details className="group border-t border-line open:flex open:flex-col">
          <summary className={`px-5 py-3 text-center text-note font-semibold text-muted transition hover:text-ink group-open:order-last group-open:border-t group-open:border-line ${SUMMARY}`}>
            <span className="group-open:hidden">Show {rest.length} more</span>
            <span className="hidden group-open:inline">Show fewer</span>
          </summary>
          <Rows items={rest} showKind={showKind} label={`More ${group.title.toLowerCase()}`} />
        </details>
      )}
    </Card>
  );
}

function Heading({ title, count, children }: { title: string; count: number; children?: ReactNode }) {
  return (
    <span className="flex items-center gap-2 px-1">
      <h2 className="text-lead font-semibold">{title}</h2>
      <span className="text-note tabular-nums text-muted">{count}</span>
      {children}
    </span>
  );
}

/** The groups of one tab. `showKind` is for groups that mix features and fixes, like a month. */
export function RoadmapGroups({ groups, showKind }: { groups: RoadmapGroup[]; showKind: boolean }) {
  return (
    <div className="mt-8 space-y-9">
      {groups.map((group) =>
        group.folded ? (
          <details key={group.title} className="group/fold">
            <summary className={`w-fit ${SUMMARY}`}>
              <Heading title={group.title} count={group.items.length}>
                <SolidGlyph name="plus" className="size-3 text-muted transition group-open/fold:rotate-45" />
              </Heading>
            </summary>
            <GroupCard group={group} showKind={showKind} />
          </details>
        ) : (
          <section key={group.title}>
            <Heading title={group.title} count={group.items.length} />
            <GroupCard group={group} showKind={showKind} />
          </section>
        ),
      )}
    </div>
  );
}
