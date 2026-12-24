import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GithubIssue, GithubPull } from "../src/lib/github";
import {
  buildRoadmap, cleanTitle, filterItems, firstParagraph, groupItems, isListed, parseFilter, parseMeta, parseTasks, roadmapFilters, roadmapPath, TEMPLATE_LABELS, toItem,
} from "../src/lib/roadmap";

const at = (day: number, month = 10) => Date.UTC(2026, month, day);

let n = 100;
function issue(over: Partial<GithubIssue> = {}): GithubIssue {
  const number = over.number ?? ++n;
  return {
    number,
    title: `Issue ${number}`,
    body: "",
    state: "open",
    stateReason: null,
    createdAt: at(1),
    closedAt: null,
    labels: [],
    byTeam: true,
    assigned: false,
    ...over,
  };
}
const shipped = (number: number, closedAt: number, over: Partial<GithubIssue> = {}) =>
  issue({ number, state: "closed", stateReason: "completed", closedAt, ...over });
const build = (issues: GithubIssue[], pulls: GithubPull[] = []) => buildRoadmap({ issues, pulls, moreOpen: false, moreClosed: false }).items;
const numbers = (items: { number: number }[]) => items.map((item) => item.number);

const POOLED = `Creators without their own payment account can't take support today.

## Research areas

- [x] **Who holds the money** — custody from supporter to creator
- [ ] **How it reaches creators** — payouts, thresholds, countries
- [ ] Ways to pay: cards, PayPal and USDC, one balance
- [ ] What the law asks

<!-- roadmap
title: Explore a pooled payment system.
summary: Work on a system that pools support payments.
category: Payments
icon: wallet
order: 10
icons: lock, coins, not-an-icon
link: Read the notes | /about#payments
link: Bad | javascript:alert(1)
link: Plain http | http://example.com
-->`;

describe("reading an issue", () => {
  it("reads the hidden block's keys, with repeats", () => {
    const meta = parseMeta(POOLED);
    expect(meta.get("title")).toEqual(["Explore a pooled payment system."]);
    expect(meta.get("link")).toHaveLength(3);
    expect(parseMeta("no block here").size).toBe(0);
  });

  it("reads the task list, with or without bold titles", () => {
    expect(parseTasks(POOLED)).toEqual([
      { title: "Who holds the money", detail: "Custody from supporter to creator", done: true },
      { title: "How it reaches creators", detail: "Payouts, thresholds, countries", done: false },
      { title: "Ways to pay", detail: "Cards, PayPal and USDC, one balance", done: false },
      { title: "What the law asks", detail: "", done: false },
    ]);
  });

  it("takes the first real paragraph as the fallback summary", () => {
    expect(firstParagraph("## Why\n\n- a list\n\nThe **actual** text, with a [link](https://x.dev).\n\nMore.")).toBe(
      "The actual text, with a link.",
    );
    expect(firstParagraph("## Why\nCreators need a way to pool payments.\n\nMore later.")).toBe("Creators need a way to pool payments.");
    expect(firstParagraph("# Title\n\n## Why\n- a list\n\nThe real text.")).toBe("The real text.");
  });

  it("builds a milestone from the block, keeping only safe links", () => {
    const item = toItem(issue({ number: 32, body: POOLED, labels: ["roadmap", "area: payments", "type: feature"] }), "planned", null);
    expect(item).toMatchObject({
      title: "Explore a pooled payment system",
      kind: "feature",
      areas: ["payments"],
      milestone: { summary: "Work on a system that pools support payments.", order: 10, first: false, links: [{ label: "Read the notes", href: "/about#payments" }] },
    });
    expect(item.milestone?.tasks).toHaveLength(4);
  });

  it("falls back to the issue's own title and first paragraph", () => {
    const item = toItem(issue({ title: "Searchable directory", body: "Find projects by language.", labels: ["roadmap"] }), "planned", null);
    expect(item).toMatchObject({ title: "Searchable directory", milestone: { summary: "Find projects by language.", order: null, periods: [] } });
  });

  it("ignores the block on an issue that isn't a milestone", () => {
    expect(toItem(issue({ title: "Plain", body: POOLED }), "planned", null)).toMatchObject({ title: "Plain", milestone: null });
  });
});

describe("titles", () => {
  it.each([
    ["Feature: Add user reporting", "Add user reporting"],
    ["feat(onboarding): simplify pricing to $3, $5 and Other", "Simplify pricing to $3, $5 and Other"],
    ["Rate limit exhausted (HTTP 403) \u2014 looking for ideas", "Rate limit exhausted (HTTP 403), looking for ideas"],
    ["Use `TextLink` in [the footer](https://evil.example)", "Use TextLink in the footer"],
    ["Roadmap: a design that grows", "Roadmap: a design that grows"],
    ["Self-hosting with drag-and-drop", "Self-hosting with drag-and-drop"],
    ["a\u202Eb\u200Bc\nd", "Abc d"],
    ["  ", "Untitled"],
  ])("%j reads %j", (raw, title) => expect(cleanTitle(raw)).toBe(title));

  it("cuts long ones, with or without spaces", () => {
    expect(Array.from(cleanTitle("word ".repeat(60))).length).toBeLessThanOrEqual(110);
    expect(Array.from(cleanTitle("x".repeat(256))).length).toBeLessThanOrEqual(110);
  });
});

describe("issues by people outside the project", () => {
  const stranger = (labels: string[], over: Partial<GithubIssue> = {}) => issue({ byTeam: false, labels, ...over });

  it("wait for a maintainer's label; the form's own labels don't count", () => {
    expect(isListed(issue())).toBe(true);
    expect(isListed(stranger([]))).toBe(false);
    expect(isListed(stranger(["type: bug", "status: needs triage"]))).toBe(false);
    expect(isListed(stranger(["type: bug", "status: needs triage", "area: site"]))).toBe(true);
    expect(isListed(stranger(["type: bug", "status: accepted"]))).toBe(true);
  });

  it("can't reach Shipped by closing their own", () => {
    expect(build([shipped(1, at(3), { byTeam: false }), shipped(2, at(3), { byTeam: false, labels: ["good first issue"] })]).map((i) => i.number)).toEqual([2]);
  });

  it("never put their own block, links or summary on the page", () => {
    const [item] = build([stranger(["roadmap"], { title: "Mine", body: POOLED })]);
    expect(item).toMatchObject({ title: "Mine", milestone: { summary: "", links: [], tasks: [], order: null } });
  });

  it("covers every label the issue forms add", () => {
    const dir = new URL("../.github/ISSUE_TEMPLATE/", import.meta.url);
    const added = readdirSync(dir).flatMap((file) => {
      const text = readFileSync(new URL(file, dir), "utf8");
      const line = /^labels:(.*)$/m.exec(text)?.[1];
      if (line === undefined) return [];
      const list = [...line.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
      expect(list.length, `${file}: write labels as ["a", "b"] on one line so this test can read them`).toBeGreaterThan(0);
      return list;
    });
    expect(added.length).toBeGreaterThan(0);
    for (const label of added) expect(TEMPLATE_LABELS).toContain(label);
  });
});

describe("planned, in progress, shipped", () => {
  it("follows the issue and its pull request", () => {
    const items = build(
      [
        issue({ number: 1 }),
        issue({ number: 2 }),
        issue({ number: 3, assigned: true }),
        issue({ number: 4 }),
        shipped(5, at(20)),
        shipped(6, at(21), { stateReason: "not_planned" }),
        shipped(7, at(21), { stateReason: "duplicate" }),
        shipped(8, at(19), { assigned: true }),
      ],
      [
        { number: 50, state: "open", closes: [2] },
        { number: 51, state: "open", closes: [2] },
        // Merged once, then the issue was opened again: it isn't being worked on.
        { number: 40, state: "merged", closes: [4, 5] },
      ],
    );
    const by = Object.fromEntries(items.map((item) => [item.number, [item.stage, item.pull]]));
    expect(by).toEqual({ 1: ["planned", null], 2: ["in-progress", 51], 3: ["in-progress", null], 4: ["planned", null], 5: ["shipped", 40], 8: ["shipped", null] });
  });

  it("starts with the milestones: the one labelled now, then by order, then by number", () => {
    const items = build([
      issue({ number: 9, createdAt: at(9) }),
      issue({ number: 10, body: "<!-- roadmap\norder: 5000\n-->", labels: ["roadmap"] }),
      issue({ number: 11, body: "<!-- roadmap\norder: 20\n-->", labels: ["roadmap"] }),
      issue({ number: 12, body: "<!-- roadmap\norder: 9999\n-->", labels: ["roadmap", "roadmap: now"] }),
      issue({ number: 14, labels: ["roadmap"] }),
      issue({ number: 13, labels: ["roadmap"] }),
      issue({ number: 8, createdAt: at(10) }),
    ]);
    expect(numbers(items)).toEqual([12, 11, 10, 13, 14, 8, 9]);
  });

  it("copes with no issues at all", () => {
    expect(build([])).toEqual([]);
    expect(groupItems([], "planned")).toEqual([]);
  });
});

describe("groups", () => {
  it("puts features before fixes, and folds upkeep while there is something else", () => {
    const items = build([
      issue({ number: 1, labels: ["type: chore"] }),
      issue({ number: 2, labels: ["type: bug"] }),
      issue({ number: 3, labels: ["type: feature"] }),
      issue({ number: 4 }),
      issue({ number: 5, labels: ["type: chore", "roadmap"] }),
    ]);
    expect(groupItems(items, "planned").map((g) => [g.title, numbers(g.items), g.folded])).toEqual([
      ["Milestones", [5], false],
      ["New features", [3], false],
      ["Improvements", [4], false],
      ["Fixes", [2], false],
      ["Behind the scenes", [1], true],
    ]);
    expect(groupItems(items.filter((i) => i.number === 1), "planned")[0].folded).toBe(false);
    expect(groupItems(items, "in-progress").some((g) => g.folded)).toBe(false);
  });

  it("sorts shipped by month, newest first, milestones at the top of their month", () => {
    const items = build([shipped(1, at(2)), shipped(2, at(9)), shipped(3, at(1, 11)), shipped(4, at(5), { labels: ["roadmap"] })]);
    expect(groupItems(items, "shipped").map((g) => [g.title, numbers(g.items)])).toEqual([["December 2026", [3]], ["November 2026", [4, 2, 1]]]);
  });

  it("filters by area; several labels match several filters, none is Other", () => {
    const items = build([
      issue({ number: 1, labels: ["area: billing"] }),
      issue({ number: 2, labels: ["area: database", "area: creator-pages"] }),
      issue({ number: 3, labels: ["area: brand-new"] }),
    ]);
    expect(numbers(filterItems(items, { stage: "planned", area: "payments" }))).toEqual([1]);
    expect(numbers(filterItems(items, { stage: "planned", area: "technical" }))).toEqual([2]);
    expect(items.find((i) => i.number === 2)?.areas[0]).toBe("creator-pages");
    expect(numbers(filterItems(items, { stage: "planned", area: "other" }))).toEqual([3]);
  });

  it("knows every area label of the project", () => {
    const labels: { name: string }[] = JSON.parse(readFileSync(new URL("../.github/labels.json", import.meta.url), "utf8"));
    for (const { name } of labels.filter((l) => l.name.startsWith("area: "))) {
      expect(build([issue({ labels: [name] })])[0].areas, name).not.toEqual(["other"]);
    }
  });
});

describe("addresses", () => {
  it("go both ways, and nothing else is a page", () => {
    for (const filter of roadmapFilters()) expect(parseFilter(roadmapPath(filter).split("/").slice(2))).toEqual(filter);
    expect(parseFilter()).toEqual({ stage: "planned", area: null });
    expect(roadmapPath({ stage: "planned", area: "payments" })).toBe("/roadmap/planned/payments");
    for (const path of [["planned"], ["nope"], ["payments"], ["shipped", "nope"], ["shipped", "site", "x"]]) expect(parseFilter(path)).toBeNull();
  });
});

describe("summary safety", () => {
  it("leaves no markup behind, even from nested or broken comments", () => {
    const summary = firstParagraph("Hello <!<!-- x -->-- y --> world <img src=x onerror=alert(1)> <3");
    expect(summary).not.toMatch(/[<>]/);
    expect(summary).toContain("Hello");
  });
});
