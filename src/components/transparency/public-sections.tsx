// The creator page's funding, milestone and AI usage sections. Server components: they render only what the
// loaders in src/lib return for the public, and nothing at all for whatever hasn't been published.

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Pill, Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { totals, VERIFICATION, type UsageLine } from "@/lib/ai-usage";
import { STATUSES, type Milestone, type MilestoneStatus } from "@/lib/milestones";
import type { PublicTransparency } from "@/lib/transparency";
import { dayLabel, money, monthLabel } from "@/lib/transparency-input";

const RECENT_UPDATES = 3;

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-title">{children}</h2>;
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = Math.min(100, Math.floor((value / max) * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="mt-3 h-2 overflow-hidden rounded-full bg-tile"
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function FundingSection({ funding }: { funding: PublicTransparency["funding"] }) {
  if (!funding) return null;
  const { goal, raised } = funding;
  return (
    <section>
      <Heading>Project funding</Heading>
      <Card inset="standard" className="mt-4">
        <p className="text-lg font-semibold tabular-nums">
          {money(raised.cents)} <span className="font-normal text-muted">raised of {money(goal.targetCents)}</span>
        </p>
        <Bar label="Project funding" value={raised.cents} max={goal.targetCents} />
        <p className="mt-3 text-sm text-muted">
          {raised.cents >= goal.targetCents ? "Target reached" : `${money(goal.targetCents - raised.cents)} to go`}
          {` · ${raised.supporters} ${raised.supporters === 1 ? "supporter" : "supporters"} · `}
          {goal.endsOn === null ? `Since ${dayLabel(goal.startsOn)}` : `${dayLabel(goal.startsOn)} to ${dayLabel(goal.endsOn)}`}
        </p>
      </Card>
    </section>
  );
}

const DOTS: Record<MilestoneStatus, "on" | "warning" | "off"> = {
  in_progress: "on",
  completed: "on",
  delayed: "warning",
  planned: "off",
  cancelled: "off",
};

// Reading order for a supporter: what is happening now, what slipped, what is next, then the past.
const GROUPS: MilestoneStatus[] = ["in_progress", "delayed", "planned", "completed", "cancelled"];

function MilestoneItem({ milestone }: { milestone: Milestone }) {
  const [latest] = milestone.updates;
  return (
    <li className="flex gap-3">
      <Status state={DOTS[milestone.status]} className="mt-2" />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-semibold">{milestone.title}</h3>
          <Pill tone={milestone.status === "in_progress" ? "accent" : "quiet"}>{STATUSES[milestone.status]}</Pill>
        </div>
        <p className="mt-1 text-sm text-muted">
          {milestone.completedDate !== null
            ? `Completed ${dayLabel(milestone.completedDate)}`
            : milestone.targetDate !== null && `Target ${dayLabel(milestone.targetDate)}`}
        </p>
        {milestone.coverAt !== null && (
          // Not next/image: the optimizer would keep a copy of an upload after its owner deletes it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/milestone-cover/${milestone.id}?v=${milestone.coverAt}`}
            alt=""
            loading="lazy"
            className="mt-3 max-h-64 w-full rounded-xl object-cover"
          />
        )}
        {milestone.description && <p className="mt-2 whitespace-pre-line text-ink/85">{milestone.description}</p>}
        {milestone.progress !== null && milestone.status !== "completed" && milestone.status !== "cancelled" && (
          <>
            <Bar label={`${milestone.title} progress`} value={milestone.progress} max={100} />
            <p className="mt-1 text-xs text-muted">{milestone.progress}% done</p>
          </>
        )}
        {latest && (
          <p className="mt-2 text-sm">
            <span className="font-semibold">Update, {dayLabel(latest.at)}:</span>{" "}
            <span className="whitespace-pre-line">{latest.body}</span>
          </p>
        )}
        {milestone.githubUrl && (
          <TextLink look="quiet" href={milestone.githubUrl} target="_blank" rel="noreferrer nofollow" className="mt-2 inline-block">
            View on GitHub
          </TextLink>
        )}
      </div>
    </li>
  );
}

function MilestonesSection({ milestones }: { milestones: Milestone[] }) {
  if (milestones.length === 0) return null;
  const sorted = GROUPS.flatMap((status) => milestones.filter((m) => m.status === status));
  const isPast = (m: Milestone) => m.status === "completed" || m.status === "cancelled";
  const current = sorted.filter((m) => !isPast(m));
  const past = sorted.filter(isPast);
  const list = (items: Milestone[]) => (
    <ol className="space-y-6">
      {items.map((m) => (
        <MilestoneItem key={m.id} milestone={m} />
      ))}
    </ol>
  );
  return (
    <section>
      <Heading>Milestones</Heading>
      <Card inset="standard" className="mt-4">
        {current.length > 0 && list(current)}
        {past.length > 0 && (
          // Open when there is nothing else, so the card never looks empty.
          <details open={current.length === 0} className={current.length > 0 ? "mt-6" : ""}>
            <summary className="cursor-pointer text-sm font-semibold">Completed and cancelled ({past.length})</summary>
            <div className="mt-4">{list(past)}</div>
          </details>
        )}
      </Card>
    </section>
  );
}

const amounts = (lines: UsageLine[]) =>
  totals(lines)
    .map(([currency, cents]) => money(cents, currency))
    .join(" + ") || "None";

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function AiUsageSection({ usage }: { usage: PublicTransparency["usage"] }) {
  if (!usage) return null;
  const current = usage.lines.filter((line) => line.month === usage.month);
  const spentUsd = current.reduce((sum, line) => sum + (line.currency === "usd" ? line.cents : 0), 0);
  const providers = [...new Set(current.map((line) => line.provider))];
  const months = [...new Set(usage.lines.map((line) => line.month))];
  return (
    <section>
      <Heading>AI usage</Heading>
      <Card inset="standard" className="mt-4">
        <p className="text-sm text-muted">{monthLabel(usage.month)}</p>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          <Figure label="Budget set by creator">{usage.budgetCents === null ? "Not set" : money(usage.budgetCents)}</Figure>
          <Figure label="Expenses reported by creator">{amounts(current)}</Figure>
          <Figure label="Independently verified">{amounts(current.filter((line) => line.verification === "api_verified"))}</Figure>
          {usage.goalCents !== null && (
            <Figure label="Support received this month">
              {money(usage.receivedCents)} <span className="text-sm font-normal text-muted">of {money(usage.goalCents)} goal</span>
            </Figure>
          )}
        </dl>
        {usage.budgetCents !== null && (
          <>
            <Bar label="Budget used" value={spentUsd} max={usage.budgetCents} />
            <p className="mt-1 text-xs text-muted">{money(spentUsd)} of the budget reported as spent (US dollar expenses only)</p>
          </>
        )}
        {usage.goalCents !== null && (
          <>
            <Bar label="Monthly funding goal" value={usage.receivedCents} max={usage.goalCents} />
            <p className="mt-1 text-xs text-muted">Support received against the monthly funding goal</p>
          </>
        )}
        {providers.length > 0 && (
          <ul className="mt-5 divide-y divide-line text-sm">
            {providers.map((provider) => (
              <li key={provider} className="flex justify-between gap-4 py-2">
                <span>{provider}</span>
                <span className="tabular-nums">{amounts(current.filter((line) => line.provider === provider))}</span>
              </li>
            ))}
          </ul>
        )}
        {months.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">Last 12 months</summary>
            {months.map((month) => (
              <div key={month} className="mt-4">
                <h3 className="text-sm font-semibold">{monthLabel(month)}</h3>
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {usage.lines
                    .filter((line) => line.month === month)
                    .map((line) => (
                      <li key={`${line.provider}-${line.currency}-${line.verification}`} className="flex justify-between gap-4">
                        <span>
                          {line.provider} · {VERIFICATION[line.verification]}
                        </span>
                        <span className="tabular-nums">{money(line.cents, line.currency)}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </details>
        )}
        <p className="mt-4 text-xs text-muted">
          Budgets and expenses are entered by the creator. buymeatokens has not checked self-reported figures.
        </p>
      </Card>
    </section>
  );
}

function RecentUpdates({ milestones }: { milestones: Milestone[] }) {
  const recent = milestones
    .flatMap((m) => m.updates.map((update) => ({ ...update, title: m.title })))
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT_UPDATES);
  if (recent.length === 0) return null;
  return (
    <section>
      <Heading>Recent updates</Heading>
      <Card inset="standard" className="mt-4">
        <ul className="space-y-4">
          {recent.map((update) => (
            <li key={update.id} className="[overflow-wrap:anywhere]">
              <p className="text-sm text-muted">
                {dayLabel(update.at)} · {update.title}
              </p>
              <p className="mt-1 whitespace-pre-line">{update.body}</p>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

export function ProjectSections({ milestones, usage }: Pick<PublicTransparency, "milestones" | "usage">) {
  if (milestones.length === 0 && !usage) return null;
  return (
    <>
      <MilestonesSection milestones={milestones} />
      <AiUsageSection usage={usage} />
      <RecentUpdates milestones={milestones} />
    </>
  );
}
