// What the roadmap page puts on screen from its issues.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RoadmapPage, { generateStaticParams } from "../src/app/roadmap/[[...filter]]/page";
import { RoadmapGroups } from "../src/components/roadmap-list";
import type { GithubIssue } from "../src/lib/github";
import { buildRoadmap, groupItems } from "../src/lib/roadmap";

vi.mock("../src/components/site-header", () => ({ SiteHeader: () => null }));
vi.mock("../src/components/site-footer", () => ({ SiteFooter: () => null }));

const issue = (number: number, over: Partial<GithubIssue> = {}): GithubIssue => ({
  number, title: `Issue ${number}`, body: "", state: "open", stateReason: null, createdAt: Date.UTC(2026, 11, 1), closedAt: null,
  labels: ["type: feature"], byTeam: true, assigned: false, ...over,
});
const list = (issues: GithubIssue[]) =>
  renderToStaticMarkup(<RoadmapGroups showKind={false} groups={groupItems(buildRoadmap({ issues, pulls: [], moreOpen: false, moreClosed: false }).items, "planned")} />);

describe("rows", () => {
  it("shows a stranger's title as text, with the only link going to the issue", () => {
    const html = list([issue(3, { title: "<img src=x onerror=alert(1)> [win](https://evil.example)", byTeam: false, labels: ["area: site"] })]);
    expect(html).toContain("&lt;img src=x");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("evil.example");
    expect(html.match(/href="[^"]+"/g)).toEqual(['href="https://github.com/Renanuya/buymeatokens-oss/issues/3"']);
  });

  it("keeps the rest behind Show more, and never for a single row", () => {
    const many = (count: number) => list(Array.from({ length: count }, (_, i) => issue(i + 1)));
    expect(many(11)).not.toContain("<details");
    const expanded = many(300);
    const disclosure = expanded.slice(expanded.indexOf("<details"));
    expect(disclosure).toMatch(/<summary[^>]*>.*Show 290 more.*Show fewer.*<\/summary>.*<ul aria-label="More /);
    expect(disclosure).not.toContain("order-last");
    expect(expanded.match(/<li/g)).toHaveLength(300);
  });

  it("opens a milestone to its summary, parts and links", () => {
    const body = "- [x] **Read data** \u2014 scoped keys\n- [ ] **Webhooks**\n\n<!-- roadmap\nsummary: For developers.\nperiods: Daily, Weekly\nlink: Read the proposal | /blog/proposal\n-->";
    const html = list([issue(8, { body, labels: ["roadmap", "roadmap: now"] })]);
    for (const text of ["<details", "Next up", "For developers.", "Read data", "Scoped keys", "Daily, Weekly", 'href="/blog/proposal"', "Follow it on GitHub"]) expect(html).toContain(text);
    expect(html.match(/\(done\)/g)).toHaveLength(1);
  });
});

describe("the page", () => {
  beforeEach(() => vi.stubEnv("GITHUB_TOKEN", ""));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const render = async (filter?: string[]) => renderToStaticMarkup(await RoadmapPage({ params: Promise.resolve({ filter }) }));
  const raw = (number: number, over = {}) => ({
    number, title: `Issue ${number}`, body: "", state: "open", created_at: "2026-12-01T00:00:00Z", closed_at: null, labels: [], assignees: [], author_association: "OWNER", ...over,
  });
  const github = (rows: unknown[]) =>
    vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.includes("state=open") ? rows : [])));

  it("has an address for every tab and area, all built ahead", () => {
    const paths = generateStaticParams().map(({ filter }) => filter.join("/"));
    expect(paths).toEqual(expect.arrayContaining(["", "in-progress", "shipped", "planned/payments", "shipped/site"]));
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("offers only areas that have something, and keeps the area on a tab where it does", async () => {
    github([raw(1, { labels: [{ name: "area: site" }] }), raw(2, { labels: [{ name: "area: payments" }] }), raw(3, { labels: [{ name: "area: site" }], assignees: [{}] })]);
    const html = await render(["planned", "site"]);
    expect(html).toMatch(/<h1 [^>]*>Roadmap<\/h1>/);
    expect(html).toMatch(/<nav aria-label="Status"[^>]*>.*?<a [^>]*aria-current="page"[^>]*>Planned<\/a>/);
    expect(html).toMatch(/<nav aria-label="Area"[^>]*>.*?<a [^>]*aria-current="page"[^>]*>Site<\/a>/);
    expect(html).toContain("Issue 1");
    expect(html).not.toContain("Issue 2");
    expect(html).toContain('href="/roadmap/planned/payments"');
    expect(html).not.toContain('href="/roadmap/planned/badges"');
    expect(html).toContain('href="/roadmap/in-progress/site"');
    expect(html).toContain('href="/roadmap/shipped"');
    expect(html).not.toContain('href="/roadmap/shipped/site"');
  });

  it("links to the open pull request", async () => {
    github([raw(1), raw(9, { pull_request: { merged_at: null }, body: "Fixes #1" })]);
    const html = await render(["in-progress"]);
    expect(html).toContain("Issue 1");
    expect(html).toContain('href="https://github.com/Renanuya/buymeatokens-oss/pull/9"');
    expect(html).toContain('aria-label="Pull request 9"');
    expect(html).toContain('href="https://github.com/Renanuya/buymeatokens-oss/issues/1"');
    expect(html).not.toContain("Issue 9");
  });

  it("says so when there is nothing, and when GitHub couldn't be asked during the build", async () => {
    github([]);
    expect(await render(["shipped"])).toContain("Nothing shipped here yet");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    expect(await render()).toContain("The roadmap is on its way");
  });
});
