import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShowHnChart } from "@/components/show-hn-chart";
import { readBundledPosts } from "@/lib/blog";
import { SHOW_HN_CSV, SHOW_HN_MONTHS } from "@/lib/show-hn-data";

/** Wilson score interval, 95%, in percent. */
function interval(hits: number, n: number) {
  const z = 1.959964;
  const p = hits / n;
  const middle = p + (z * z) / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [middle - half, middle + half].map((x) => ((100 * Math.max(0, x)) / (1 + (z * z) / n)).toFixed(1));
}

const post = readBundledPosts().find((p) => p.slug === "show-hn-ai-co-author-data")!;
const expected = SHOW_HN_MONTHS.map(({ month, projects, withLine }) => {
  const [low, high] = interval(withLine, projects);
  return { month, projects, withLine, share: ((100 * withLine) / projects).toFixed(1), low, high };
});

describe("Show HN data", () => {
  it("has every month of 2025 and 2026, and the total the post names", () => {
    expect(SHOW_HN_MONTHS.map((m) => m.month)).toEqual(
      [2025, 2026].flatMap((y) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`)),
    );
    const total = SHOW_HN_MONTHS.reduce((sum, m) => sum + m.projects, 0);
    expect(post.body).toContain(total.toLocaleString("en-US"));
  });

  it("shows the same numbers in the post's table and the CSV", () => {
    const table = [...post.body.matchAll(/^\| \w{3} \d{4}.*\| (\d+) \| ([\d.]+)% \| ([\d.]+)% to ([\d.]+)% \|$/gm)].map((m) => m.slice(1));
    expect(table).toEqual(expected.map((m) => [String(m.projects), m.share, m.low, m.high]));
    const csv = readFileSync(`public${SHOW_HN_CSV}`, "utf8").trim().split(/\r?\n/).slice(1).map((line) => line.split(",").slice(0, 6));
    expect(csv).toEqual(expected.map((m) => [m.month, String(m.projects), String(m.withLine), m.share, m.low, m.high]));
  });

  it("draws a bar for each month and says the last one is incomplete", () => {
    const html = renderToStaticMarkup(<ShowHnChart />);
    expect(html.match(/title="/g)).toHaveLength(24);
    expect(html).toContain('title="December 2026: 32.6% so far"');
    expect(html).toContain("December 2026 is incomplete");
    expect(html).toMatch(/role="img" aria-label="Bar chart/);
  });
});
