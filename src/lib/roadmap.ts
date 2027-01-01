// The public roadmap (buymeatokens.com/roadmap) is the project's GitHub issues, so nobody edits the page by hand.
//
// - Every open issue is on it. Someone from outside the project can open one too, so theirs waits until a maintainer
//   gives it a label (the ones an issue form adds by itself don't count).
// - Planned: open. In progress: open, and a pull request that closes it is open or a maintainer assigned it.
//   Shipped: closed as completed. Closed as not planned or as a duplicate, it's gone.
// - Labels say what it is: `type:` picks the group, `area:` the filter.
// - `roadmap` marks the few big milestones, `roadmap: now` the one that comes first. Those can have a hidden block with
//   a nicer title, a summary, an order and links, and their task list shows when they're opened.
//
// See docs/roadmap.md.

import { plainText, wordCut } from "./creator-card";
import { SOURCE_REPO } from "./config";
import { repoIssues, type GithubIssue, type RepoIssues } from "./github";

export const ROADMAP_LABEL = "roadmap";
export const NOW_LABEL = "roadmap: now";

/** What .github/ISSUE_TEMPLATE puts on a new issue by itself; whoever opens the issue gets these. */
export const TEMPLATE_LABELS = ["type: bug", "type: feature", "area: translations", "status: needs triage"];

export const STAGES = [
  { key: "planned", label: "Planned" },
  { key: "in-progress", label: "In progress" },
  { key: "shipped", label: "Shipped" },
] as const;
export type Stage = (typeof STAGES)[number]["key"];

/** The filters, in words visitors know. An issue's first match here is the one its row shows. */
export const AREAS = [
  { key: "creator-pages", label: "Creator pages", from: ["area: creator-pages"] },
  { key: "payments", label: "Payments", from: ["area: payments", "area: billing"] },
  { key: "badges", label: "Badges", from: ["area: badges"] },
  { key: "emails", label: "Emails", from: ["area: emails"] },
  { key: "integrations", label: "Integrations", from: ["area: api"] },
  { key: "sign-in", label: "Sign-in", from: ["area: auth"] },
  { key: "site", label: "Site", from: ["area: site", "area: translations"] },
  { key: "technical", label: "Technical", from: ["area: database", "area: infra"] },
  { key: "other", label: "Other", from: [] },
] as const;
export type Area = (typeof AREAS)[number]["key"];
export const areaLabel = (area: Area) => AREAS.find((a) => a.key === area)!.label;

export type Kind = "feature" | "improvement" | "fix" | "upkeep";
export const KIND_LABELS: Record<Exclude<Kind, "improvement">, string> = { feature: "New", fix: "Fix", upkeep: "Upkeep" };

export type RoadmapLink = { href: string; label: string };
export type RoadmapTask = { title: string; detail: string; done: boolean };

export type Milestone = {
  summary: string;
  /** From the hidden block; null when it has none, and those come after every ordered one. */
  order: number | null;
  /** Labelled `roadmap: now`. */
  first: boolean;
  links: RoadmapLink[];
  periods: string[];
  tasks: RoadmapTask[];
};

export type RoadmapItem = {
  number: number;
  /** Plain text, whoever wrote it. */
  title: string;
  stage: Stage;
  kind: Kind;
  areas: Area[];
  /** The pull request that closes it: open while in progress, merged once shipped. */
  pull: number | null;
  /** When it shipped, or was added. */
  at: number;
  milestone: Milestone | null;
};

export type Roadmap = {
  /** Milestones first, then the newest. */
  items: RoadmapItem[];
  /** Whether GitHub has open issues, or older shipped ones, that aren't in `items`. */
  moreOpen: boolean;
  moreShipped: boolean;
};

const TITLE_MAX = 110;
const META_RE = /<!--\s*roadmap\b([\s\S]*?)-->/i;

/** The `key: value` lines of the hidden roadmap block; `link` may repeat. */
export function parseMeta(body: string): Map<string, string[]> {
  const meta = new Map<string, string[]>();
  const block = META_RE.exec(body)?.[1] ?? "";
  for (const line of block.split(/\r?\n/)) {
    const match = /^\s*([a-z][a-z-]*)\s*:\s*(.+?)\s*$/i.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    meta.set(key, [...(meta.get(key) ?? []), match[2]]);
  }
  return meta;
}

/** Task list items: `- [x] **Title** — detail`, `- [ ] Title: detail` or just `- [ ] Title`. */
export function parseTasks(body: string): RoadmapTask[] {
  const tasks: RoadmapTask[] = [];
  for (const line of body.replace(META_RE, "").split(/\r?\n/)) {
    const match = /^\s*[-*]\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const text = match[2];
    const bold = /^\*\*(.+?)\*\*\s*(?:[—–:-]\s*)?(.*)$/.exec(text);
    const split = bold ?? /^([^:—–]+?)\s*[:—–]\s+(.+)$/.exec(text);
    const title = plainText(split ? split[1] : text).trim();
    const detail = split ? plainText(split[2]).trim() : "";
    // "— custody from supporter to creator" reads naturally on GitHub; on the page it starts a sentence.
    const sentence = detail.replace(/\.$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    if (title) tasks.push({ title, detail: sentence, done: match[1] !== " " });
  }
  return tasks;
}

/**
 * The first real paragraph of the body as plain text: no headings, lists, quotes, comments or the hidden block.
 * It's rendered as text (React escapes it), and any angle bracket left after removing comments goes too, so nested
 * or broken comments can't turn back into markup.
 */
export function firstParagraph(body: string): string {
  const text = body.replace(META_RE, "").replace(/<!--[\s\S]*?-->/g, " ");
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    // A heading line right above the text ("## Why" then "Because...") is dropped, not the paragraph under it.
    const lines = block.trim().split(/\r?\n/);
    while (lines.length && /^#{1,6}(\s|$)/.test(lines[0].trim())) lines.shift();
    const trimmed = lines.join("\n").trim();
    if (!trimmed || /^([-*+]\s|\d+\.\s|>|\||```)/.test(trimmed)) continue;
    return plainText(trimmed).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  }
  return "";
}

/** Only site paths and https links, so an issue body can't put a javascript: or data: URL on the page. */
function safeHref(href: string): string | null {
  if (/^\/(?!\/)[^\s]*$/.test(href)) return href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * An issue's title as one plain line: no Markdown marks, no invisible or direction-changing characters, no "feat(x):"
 * or "Feature:" in front, and a comma where a dash was used as a pause. React escapes the rest.
 */
export function cleanTitle(title: string): string {
  const line = title
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, (run) => (/\s/.test(run) ? " " : ""))
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .replace(/^\s*(?:(?:feat|fix|chore|docs|style|refactor|perf|test|ci|build)(?:\([^)]*\))?!?|feature|idea|bug|task)\s*:\s*/i, "")
    .replace(/\s+(?:-{1,2}|–|—)\s+/g, ", ")
    .trim()
    .replace(/(?<![.!?])\.$/, "");
  return wordCut(line.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), TITLE_MAX) || "Untitled";
}

/** Whether the page shows it: ours, or a maintainer has labelled it. */
export function isListed(issue: GithubIssue): boolean {
  return issue.byTeam || issue.labels.some((label) => !TEMPLATE_LABELS.includes(label));
}

function kindOf(labels: string[]): Kind {
  if (labels.includes("type: feature")) return "feature";
  if (labels.includes("type: bug") || labels.includes("type: security")) return "fix";
  if (labels.includes("type: chore") || labels.includes("type: docs")) return "upkeep";
  return "improvement";
}

function areasOf(labels: string[]): Area[] {
  const areas = AREAS.filter((area) => area.from.some((label) => labels.includes(label))).map((area) => area.key);
  return areas.length > 0 ? areas : ["other"];
}

function stageOf(issue: GithubIssue, pull: number | null): Stage | null {
  if (issue.state === "closed") return issue.stateReason === "completed" ? "shipped" : null;
  return pull !== null || issue.assigned ? "in-progress" : "planned";
}

/** The milestone part of an issue labelled `roadmap`. A stranger's text can change after it was labelled, so theirs has none of its own words. */
function toMilestone(issue: GithubIssue): Milestone {
  const body = issue.byTeam ? issue.body : "";
  const meta = parseMeta(body);
  const one = (key: string) => meta.get(key)?.[0]?.trim() ?? "";
  const order = Number(one("order"));
  return {
    summary: one("summary") || wordCut(firstParagraph(body), 260),
    order: one("order") !== "" && Number.isFinite(order) ? order : null,
    first: issue.labels.includes(NOW_LABEL),
    links: (meta.get("link") ?? []).flatMap((value) => {
      const [label, href] = value.split("|").map((part) => part.trim());
      const safe = label && href ? safeHref(href) : null;
      return safe ? [{ label, href: safe }] : [];
    }),
    periods: one("periods").split(",").map((p) => p.trim()).filter(Boolean),
    tasks: parseTasks(body),
  };
}

export function toItem(issue: GithubIssue, stage: Stage, pull: number | null): RoadmapItem {
  const milestone = issue.labels.includes(ROADMAP_LABEL) ? toMilestone(issue) : null;
  const title = milestone && issue.byTeam ? parseMeta(issue.body).get("title")?.[0] : undefined;
  return {
    number: issue.number,
    title: cleanTitle(title ?? issue.title),
    stage,
    kind: kindOf(issue.labels),
    areas: areasOf(issue.labels),
    pull,
    at: issue.closedAt ?? issue.createdAt,
    milestone,
  };
}

/** Milestones first: the one labelled "now", then by order, then by number. Everything else newest first. */
function compare(a: RoadmapItem, b: RoadmapItem): number {
  if (a.milestone && b.milestone && a.stage !== "shipped" && b.stage !== "shipped") {
    return (
      Number(b.milestone.first) - Number(a.milestone.first) ||
      (a.milestone.order ?? Number.MAX_VALUE) - (b.milestone.order ?? Number.MAX_VALUE) ||
      a.number - b.number
    );
  }
  if (Boolean(a.milestone) !== Boolean(b.milestone)) return a.milestone ? -1 : 1;
  return b.at - a.at || b.number - a.number;
}

export function buildRoadmap({ issues, pulls, moreOpen, moreClosed }: RepoIssues): Roadmap {
  // The newest pull request for each issue, separately for open and merged ones.
  const closers = { open: new Map<number, number>(), merged: new Map<number, number>() };
  for (const pull of pulls) {
    for (const number of pull.closes) closers[pull.state].set(number, Math.max(pull.number, closers[pull.state].get(number) ?? 0));
  }
  const items = issues.filter(isListed).flatMap((issue) => {
    const pull = closers[issue.state === "open" ? "open" : "merged"].get(issue.number) ?? null;
    const stage = stageOf(issue, pull);
    return stage ? [toItem(issue, stage, pull)] : [];
  });
  return { items: items.sort(compare), moreOpen, moreShipped: moreClosed };
}

export type RoadmapFilter = { stage: Stage; area: Area | null };

/** The page's address for a filter: /roadmap, /roadmap/shipped, /roadmap/planned/payments. */
export function roadmapPath({ stage, area }: RoadmapFilter): string {
  if (area) return `/roadmap/${stage}/${area}`;
  return stage === "planned" ? "/roadmap" : `/roadmap/${stage}`;
}

/** Every address the page has. The set is fixed, so each one is built ahead and keeps its last good copy. */
export function roadmapFilters(): RoadmapFilter[] {
  return STAGES.flatMap(({ key: stage }) => [{ stage, area: null }, ...AREAS.map(({ key: area }) => ({ stage, area }))]);
}

export function parseFilter(segments: string[] = []): RoadmapFilter | null {
  const path = ["/roadmap", ...segments].join("/");
  return roadmapFilters().find((filter) => roadmapPath(filter) === path) ?? null;
}

export function filterItems(items: RoadmapItem[], { stage, area }: RoadmapFilter): RoadmapItem[] {
  return items.filter((item) => item.stage === stage && (!area || item.areas.includes(area)));
}

export type RoadmapGroup = { title: string; items: RoadmapItem[]; folded: boolean };

const GROUPS: { title: string; has: (item: RoadmapItem) => boolean }[] = [
  { title: "Milestones", has: (item) => item.milestone !== null },
  { title: "New features", has: (item) => item.kind === "feature" },
  { title: "Improvements", has: (item) => item.kind === "improvement" },
  { title: "Fixes", has: (item) => item.kind === "fix" },
  { title: "Behind the scenes", has: (item) => item.kind === "upkeep" },
];

/** Shipped by month; the rest by kind, with upkeep last, and folded while there is something else to read. */
export function groupItems(items: RoadmapItem[], stage: Stage): RoadmapGroup[] {
  const groups = new Map<string, RoadmapItem[]>(stage === "shipped" ? [] : GROUPS.map((group) => [group.title, []]));
  const ordered = stage === "shipped" ? [...items].sort((a, b) => b.at - a.at) : items;
  for (const item of ordered) {
    const title = stage === "shipped"
      ? new Date(item.at).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      : GROUPS.find((group) => group.has(item))!.title;
    groups.set(title, [...(groups.get(title) ?? []), item]);
  }
  const filled = [...groups].filter(([, list]) => list.length > 0);
  return filled.map(([title, list]) => ({
    title,
    // A month starts with its milestones.
    items: stage === "shipped" ? [...list].sort(compare) : list,
    folded: stage === "planned" && filled.length > 1 && title === "Behind the scenes",
  }));
}

let loading: Promise<Roadmap | null> | null = null;

/**
 * The roadmap for one page. Pages that refresh at the same moment share one load: Next asks again for each of them
 * when the cached answers are stale, which would multiply the requests by the number of tabs and filters.
 */
export function loadRoadmap(): Promise<Roadmap | null> {
  loading ??= load().finally(() => { loading = null; });
  return loading;
}

/**
 * The roadmap from GitHub. If GitHub doesn't answer during a build or local development, the page shows a short fallback
 * (null). Later, a failed refresh throws instead, and Next keeps serving the last page that worked.
 */
async function load(): Promise<Roadmap | null> {
  let failure = "";
  const found = await repoIssues(SOURCE_REPO, (reason) => { failure = reason; });
  if (found) return buildRoadmap(found);
  if (process.env.NODE_ENV === "development" || process.env.NEXT_PHASE === "phase-production-build") return null;
  throw new Error(`GitHub didn't return the roadmap issues; keeping the last roadmap page.${failure ? ` ${failure}` : ""}`);
}
