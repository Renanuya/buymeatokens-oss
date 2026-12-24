import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/applications", () => ({ listRecentCreators: async () => [] }));
vi.mock("../src/lib/blog-store", () => ({ getPublishedPosts: async () => [] }));

import Home from "../src/app/page";

const text = (html: string) =>
  html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

async function home(earlyAccess: "true" | "false") {
  vi.stubEnv("EARLY_ACCESS_OPEN", earlyAccess);
  const html = renderToStaticMarkup(await Home());
  const section = html.slice(html.indexOf('id="faq"'), html.indexOf("</section>", html.indexOf('id="faq"')));
  // Each column is a div whose first child is a question.
  const columns = section.split(/<div[^>]*>(?=<details)/).slice(1).map((column) =>
    [...column.matchAll(/<details.*?<summary[^>]*>(.*?)<\/summary><p[^>]*>(.*?)<\/p><\/details>/g)].map((m) => ({ q: text(m[1]), a: text(m[2]) })),
  );
  const jsonLd = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)![1]) as Record<string, unknown>[];
  const faq = jsonLd.find((entry) => entry["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  return { section, columns, structured: faq.mainEntity.map((item) => ({ q: item.name, a: item.acceptedAnswer.text })) };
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
