// Pieces of a creator's public page, some shared with the dashboard. No hooks, so they render on the server.

import type { ReactNode } from "react";
import { useT } from "#language";
import { avatarClass, type AvatarSize } from "@/components/avatar";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { ArrowUpRight, GitHubIcon, LinkIcon } from "@/components/icons";
import { SocialIcon } from "@/components/social-icons";
import { SupportThread, type ThreadCreator } from "@/components/support-thread";
import { TokenUseMark } from "@/components/token-use-icon";
import { Card, NightLabel, NightRing } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { IconTile } from "@/components/ui/icon-tile";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Pill } from "@/components/ui/status";
import { compactNumber, formatTokens, formatUsd, initials, shortName, timeAgo } from "@/lib/format";
import type { RepoStats } from "@/lib/github";
import { displayUrl, githubRepo, tokenUseEntries, type GoalPeriod } from "@/lib/profile";
import { socialEntries, type Socials } from "@/lib/socials";

/** One card per network: logo, network name, and the handle or address. */
/** `appear` (the page editor) lets each link rise in as it's added. `narrow` is for a column too slim for three cards in a row. */
export function SocialLinks({ socials, className = "", appear = false, narrow = false }: { socials: Socials; className?: string; appear?: boolean; narrow?: boolean }) {
  const t = useT();
  const entries = socialEntries(socials);
  if (!entries.length) return null;
  return (
    <ul className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${narrow ? "" : "xl:grid-cols-3"} ${className}`} aria-label={t("Links")}>
      {entries.map((s) => (
        <li key={s.key} className={`min-w-0 ${appear ? "rise-in" : ""}`}>
          <a
            href={s.url}
            target="_blank"
            rel="me noopener noreferrer nofollow"
            className="card card-compact group flex items-center gap-3 transition duration-300 hover:border-button-hover-edge hover:shadow-card"
          >
            <IconTile size="sm" tone="strong">
              <SocialIcon network={s.key} />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-5">{s.key === "website" ? t("Website") : s.label}</span>
              <span className="block truncate text-xs text-muted">{s.detail ?? displayUrl(s.url)}</span>
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-ink" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function RepoStat({ icon, value, label }: { icon: SolidGlyphName; value: string; label: string }) {
  return (
    <div className="@xl:px-4 @xl:first:pl-0">
      <p className="eyebrow flex items-center gap-2">
        <SolidGlyph name={icon} className="size-4 shrink-0" />
        {label}
      </p>
      <p className="mt-2 font-display text-2xl font-semibold leading-none tracking-heading tabular-nums">{value}</p>
    </div>
  );
}

/** What the creator is building: the repo (with live GitHub numbers when it's on GitHub) or a site. */
export function ProjectCard({
  url,
  name,
  stats,
  className = "",
}: {
  url: string;
  name: string | null;
  stats: RepoStats | null;
  className?: string;
}) {
  const t = useT();
  const isGithub = Boolean(githubRepo(url));
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={`card card-inset group block transition duration-300 hover:border-button-hover-edge hover:shadow-card ${className}`}
    >
      <div className="flex items-center gap-4">
        <IconTile size="lg" tone="strong">
          {isGithub ? <GitHubIcon className="size-5" /> : <LinkIcon className="size-5" />}
        </IconTile>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{t("Building")}</p>
          <Heading as="p" size="card" className="mt-0.5 line-clamp-2 wrap-anywhere">{name || displayUrl(url)}</Heading>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-ink" />
      </div>
      {stats?.description && <p className="mt-4 text-lead leading-relaxed text-prose">{stats.description}</p>}
      {stats && (
        // Four in a row only when the card itself is wide enough for the longest label on one line.
        <div className="@container mt-5 border-t border-line pt-5">
          <div className="grid grid-cols-2 gap-y-5 @xl:grid-cols-4 @xl:divide-x @xl:divide-line">
            <RepoStat icon="star" value={compactNumber(stats.stars)} label={t(stats.stars === 1 ? "Star" : "Stars")} />
            <RepoStat icon="fork" value={compactNumber(stats.forks)} label={t(stats.forks === 1 ? "Fork" : "Forks")} />
            <RepoStat icon="issue" value={compactNumber(stats.openIssues)} label={t("Open issues")} />
            <RepoStat
              icon="pull-request"
              value={stats.openPulls === null ? "–" : compactNumber(stats.openPulls)}
              label={t("Pull requests")}
            />
          </div>
        </div>
      )}
      <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="truncate">{stats?.fullName ? `github.com/${stats.fullName}` : displayUrl(url)}</span>
        {stats?.language && (
          <span className="inline-flex items-center gap-1.5">
            <SolidGlyph name="code" className="size-3 shrink-0" />
            {stats.language}
          </span>
        )}
        {stats?.pushedAt && (
          <span className="inline-flex items-center gap-1.5">
            <SolidGlyph name="clock" className="size-3 shrink-0" />
            {t("Updated {ago}", { ago: timeAgo(stats.pushedAt, Date.now(), t) })}
          </span>
        )}
      </p>
    </a>
  );
}

/** "Where the tokens go": one row per line the creator wrote, with the icon they picked for it. */
export function TokenUse({ text, className = "" }: { text: string; className?: string }) {
  const lines = tokenUseEntries(text);
  if (!lines.length) return null;
  return (
    <ul className={`grid grid-cols-1 gap-2 ${className}`}>
      {lines.map(({ text: line, icon }, i) => (
        <li key={i}>
          <Card inset="compact" className="flex h-full items-center gap-3">
            <IconTile size="sm" tone="strong">
              <TokenUseMark icon={icon} />
            </IconTile>
            <span className="min-w-0 break-words text-lead leading-snug text-prose [overflow-wrap:anywhere]">{line}</span>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function goalPercent(reached: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.floor((reached / goal) * 100));
}

/** The name of the goal card and what stands at its end. One height for the percent and an empty card's Add, so it fills in place. */
const GOAL_HEAD = "relative flex min-h-6 items-center justify-between gap-3";
const GOAL_RING = "-right-16 -top-20 size-48";

/** How far the goal is: a night card with a bar. */
export function GoalProgress({
  reached,
  goal,
  period = "one-time",
  className = "",
}: {
  reached: number;
  goal: number;
  period?: GoalPeriod;
  className?: string;
}) {
  const t = useT();
  const percent = goalPercent(reached, goal);
  const done = reached >= goal;
  return (
    <Card tone="night" inset="standard" className={className}>
      <NightRing className={GOAL_RING} />
      <div className={GOAL_HEAD}>
        <NightLabel>
          {period === "monthly" ? t("Token goal · this month") : t("Token goal")}
        </NightLabel>
        <Pill tone="accent">{percent}%</Pill>
      </div>
      <p className="relative mt-4 font-display text-title font-semibold leading-none tracking-heading tabular-nums">
        {formatTokens(reached)} <span className="text-muted">/ {formatTokens(goal)}</span>
      </p>
      <ProgressBar
        percent={reached > 0 ? Math.max(3, percent) : 0}
        role="progressbar"
        aria-label={t("Token goal")}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(reached, goal)}
        aria-valuetext={t("{reached} of {goal} tokens", { reached: formatTokens(reached), goal: formatTokens(goal) })}
        className="relative mt-4"
      />
      <p className="relative mt-3 text-xs text-muted">
        {done ? (
          <span className="font-semibold text-accent-text">{t("Goal reached. Thank you, everyone!")}</span>
        ) : (
          t(period === "monthly" ? "{units} AI tokens to go this month" : "{units} AI tokens to go", { units: formatTokens(Math.max(0, goal - reached)) })
        )}
      </p>
    </Card>
  );
}

/**
 * The goal card before there's a goal (the page editor): the same dark card, empty, with its Add where the percent
 * shows, so adding one fills the card in place.
 */
export function RestingGoal({ action }: { action: ReactNode }) {
  return (
    <Card tone="night" inset="standard">
      <NightRing className={GOAL_RING} />
      <div className={GOAL_HEAD}>
        <NightLabel on={false}>Token goal</NightLabel>
        <div className="-my-1">{action}</div>
      </div>
      <p className="relative mt-4 font-display text-title font-semibold leading-none tracking-heading text-muted">No token goal set</p>
      <ProgressBar percent={0} aria-hidden className="relative mt-4" />
      <p className="relative mt-3 text-xs text-muted">Pick an amount, once or every month.</p>
    </Card>
  );
}

// Initials tiles in the site's colors, picked by name so the same supporter always gets the same one.
const TILE_COLORS = ["bg-lilac text-ink", "bg-fuel text-on-fuel", "bg-action text-on-action", "bg-primary text-on-primary", "bg-lilac-soft text-accent-text"];

/** A supporter has no picture: an avatar's size and corners, in a colour of their own. */
export function SupporterAvatar({ name, size = "sm" }: { name: string; size?: AvatarSize }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = name ? TILE_COLORS[hash % TILE_COLORS.length] : "bg-tile text-muted";
  return (
    <span aria-hidden className={`grid place-items-center font-bold tracking-heading ${avatarClass(size)} ${color}`}>
      {name ? initials(name) : <SolidGlyph name="heart" />}
    </span>
  );
}

function SupportReaction({ creatorName, className = "" }: { creatorName: string; className?: string }) {
  const label = useT()("Liked by {name}", { name: shortName(creatorName) || creatorName });
  return (
    <span role="img" aria-label={label} title={label} className={`inline-grid size-5 shrink-0 place-items-center rounded-full border border-line bg-surface text-selected-text ${className}`}>
      <SolidGlyph name="heart" className="size-3" />
    </span>
  );
}

/** The full date and time in UTC, such as "Dec 24, 2026, 3:05 PM UTC", so the server and the browser print the same text. */
const exactTime = (ms: number) =>
  `${new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC`;

/**
 * One payment with its message. The public page shows the tokens; the dashboard (`amountCents`) also shows the
 * money, like the landing page's payment cards.
 */
export function SupportItem({
  name,
  units,
  message,
  at,
  amountCents,
  refundedCents = 0,
  test = false,
  compact = false,
  thread,
}: {
  name: string;
  /** Null when the creator hides token amounts. */
  units: number | null;
  message: string;
  at: number;
  amountCents?: number;
  /** What a partial refund took off amountCents; only the creator sees it. */
  refundedCents?: number;
  test?: boolean;
  /** Smaller type, for the dashboard. */
  compact?: boolean;
  /** The creator's like and reply; `owner` adds the buttons to change them. */
  thread?: { donationId: string; reply: string | null; repliedAt: number | null; liked: boolean; creator: ThreadCreator; owner: boolean };
}) {
  const t = useT();
  return (
    <li className={`support-item flex items-start gap-3.5 ${compact ? "py-3.5" : "py-4"}`}>
      <SupporterAvatar name={name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-lead leading-snug text-muted [overflow-wrap:anywhere]">
            {t.rich("{name} bought {tokens}", {
              name: <span className="font-semibold text-ink">{name || t("Someone")}</span>,
              tokens: (
                <span className={`font-semibold text-accent-text ${test ? "mr-2" : ""}`}>
                  {units === null ? t("AI tokens") : t("{units} AI tokens", { units: formatTokens(units) })}
                </span>
              ),
            })}
            {test && (
              <Pill tone="accent" className="align-middle">{t("test")}</Pill>
            )}
          </p>
          {amountCents !== undefined ? (
            <span className="shrink-0 font-display text-lg font-semibold leading-none tabular-nums text-success-icon">
              +{formatUsd(amountCents)}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className="text-xs text-muted">
            <time dateTime={new Date(at).toISOString()} title={exactTime(at)}>
              {timeAgo(at, Date.now(), t)}
            </time>
            {refundedCents > 0 && ` · ${t("{amount} refunded", { amount: formatUsd(refundedCents) })}`}
          </p>
          {!message && thread?.liked && !thread.owner && <SupportReaction creatorName={thread.creator.name} />}
        </div>
        {message && (
          <p
            className={`support-message mt-2 w-fit max-w-full break-words rounded-panel rounded-tl-lg bg-tile leading-relaxed text-prose [overflow-wrap:anywhere] ${
              compact ? "px-3 py-2 text-sm" : "px-3.5 py-2.5 text-lead"
            }`}
          >
            {message}
            {thread?.liked && !thread.owner && <SupportReaction creatorName={thread.creator.name} className="absolute -bottom-1 -right-2" />}
          </p>
        )}
        {thread && <SupportThread supporterName={name} {...thread} />}
      </div>
    </li>
  );
}

/** Shared appearance for public profile statistics. */
export function ProfileStat({ icon, value, label }: { icon: SolidGlyphName; value: string | number; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted">
      <SolidGlyph name={icon} className="size-4 shrink-0" />
      <span>
        <span className="font-semibold text-ink">{value}</span> {label}
      </span>
    </span>
  );
}

/** Token total for headers ("21M AI tokens received"). */
export function TokenCount({ units, label }: { units: number; label: string }) {
  return <ProfileStat icon="token" value={formatTokens(units)} label={label} />;
}
