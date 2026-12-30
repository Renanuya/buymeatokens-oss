import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/recent-creators", () => ({ listRecentCreators: async () => [] }));
vi.mock("../src/lib/blog-store", () => ({ getPublishedPosts: async () => [] }));

import Home from "../src/app/page";
import { visibleText } from "./visible-text";


async function home(earlyAccess: "true" | "false") {
  vi.stubEnv("EARLY_ACCESS_OPEN", earlyAccess);
  const html = renderToStaticMarkup(await Home());
  const section = html.slice(html.indexOf('id="faq"'), html.indexOf("</section>", html.indexOf('id="faq"')));
  // Each column is a div whose first child is a question.
  const columns = section.split(/<div[^>]*>(?=<details)/).slice(1).map((column) =>
    [...column.matchAll(/<details.*?<summary[^>]*>(.*?)<\/summary><p[^>]*>(.*?)<\/p><\/details>/g)].map((m) => ({ q: visibleText(m[1]), a: visibleText(m[2]) })),
  );
  const jsonLd = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)![1]) as Record<string, unknown>[];
  const faq = jsonLd.find((entry) => entry["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  return { html, section, columns, structured: faq.mainEntity.map((item) => ({ q: item.name, a: item.acceptedAnswer.text })) };
}

afterEach(() => vi.unstubAllEnvs());

describe.each(["true", "false"] as const)("homepage questions, early access open: %s", (earlyAccess) => {
  it("has the same number of questions on both sides", async () => {
    const { section, columns } = await home(earlyAccess);
    expect(columns).toHaveLength(2);
    expect(columns[0].length).toBeGreaterThan(0);
    expect(columns[1]).toHaveLength(columns[0].length);
    expect(columns.flat()).toHaveLength(section.split("<details").length - 1);
  });

  it("gives search engines exactly the questions and answers it shows", async () => {
    const { columns, structured } = await home(earlyAccess);
    expect(structured).toEqual(columns.flat());
  });
});

describe("homepage sections", () => {
  it("opens an answer without moving the questions above it", async () => {
    const { html } = await home("true");
    // Centred content moves up by half of what an answer adds.
    expect(html.match(/<section id="faq"[^>]*>/)![0]).not.toMatch(/justify-center|content-center|place-content/);
  });

  it("shows keyboard focus on every question", async () => {
    const { section } = await home("true");
    for (const [summary] of section.matchAll(/<summary[^>]*>/g)) {
      expect(summary).toContain("focus-visible:outline-focus");
      expect(summary).not.toContain("outline-none");
    }
  });

  it("clips the demo's dark panel instead of making it a box a link to its text can scroll", async () => {
    const { html } = await home("true");
    const panel = html.match(/<div class="([^"]*bg-night[^"]*)"/)![1];
    expect(panel).toContain("overflow-clip");
    expect(panel).not.toContain("overflow-hidden");
  });

  it("keeps the Discord card's main button white in both themes", async () => {
    const { html } = await home("true");
    // The button takes its colours from the night card, where they are the same in both themes.
    expect(html).toMatch(/<article class="on-night (?:(?!<\/article>).)*<a class="btn-dark[^"]*"[^>]*>Join the Discord/);
    const night = readFileSync("src/app/theme.css", "utf8").split("\n.on-night {")[1].split("\n}")[0];
    expect(night).toContain("--color-action: #ffffff;");
    expect(night).toContain("--color-on-action: #000000;");
  });
});
