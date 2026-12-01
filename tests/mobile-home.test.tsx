import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileHome } from "@/components/mobile-home";
import { CompactSiteFooter } from "@/components/compact-site-footer";
import FaqPage from "@/app/faq/page";
import sitemap from "@/app/sitemap";
import { accessCopy } from "@/lib/access-copy";
import { productFaqs } from "@/lib/product-faq";
import Home from "@/app/page";

vi.mock("@/lib/db", () => ({ query: vi.fn().mockResolvedValue({ rows: [], rowsAffected: 0 }), str: (value: unknown) => String(value ?? "") }));
afterEach(() => vi.unstubAllEnvs());

describe("compact mobile landing content", () => {
  it("offers creation and a real creator page without repeating the desktop demo or FAQ", () => {
    const html = renderToStaticMarkup(<MobileHome creators={[{ username: "maker", displayName: "Ada Morgan", avatarUrl: null }]} />);
    expect(html).toContain("Good code.");
    expect(html).toContain('href="/api/auth/github"');
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('href="/maker"');
    expect(html).toContain("Ada Morgan");
    expect(html).toContain("Provider fees may apply.");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<details");
    expect(html).not.toContain("Questions &amp; answers");
  });

  it("uses discovery as the fallback and keeps help/legal information reachable", () => {
    const html = renderToStaticMarkup(<><MobileHome creators={[]} /><CompactSiteFooter /></>);
    for (const href of ["/directory", "/faq", "/about", "/terms", "/privacy", "/faq/taxes"]) expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain("undefined");
    expect(html).toContain("Payments &amp; fees");
    expect(html).toContain("does not hold");
  });
});

describe("dedicated FAQs", () => {
  it("preserves neutral product copy in both FAQ surfaces, structured data and footers", async () => {
    const home = renderToStaticMarkup(await Home());
    const faq = renderToStaticMarkup(<FaqPage />);
    const neutralAnswer = productFaqs(accessCopy())[0].a;
    for (const html of [home, faq, renderToStaticMarkup(<CompactSiteFooter />)]) {
      expect(html).not.toMatch(/buy[ -]?me[ -]?a[ -]?coffee|ko[ -]?fi|href="\/alternatives/i);
    }
    for (const html of [home, faq]) {
      expect(html).toContain(neutralAnswer);
      for (const match of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) {
        expect(JSON.stringify(JSON.parse(match[1]))).not.toMatch(/buy[ -]?me[ -]?a[ -]?coffee|ko[ -]?fi/i);
      }
    }
  });

  it("keeps every answer visible on demand with matching structured data and a sitemap entry", async () => {
    const html = renderToStaticMarkup(<FaqPage />);
    const match = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(html);
    const schema = JSON.parse(match![1]);
    expect(schema["@type"]).toBe("FAQPage");
    const faqs = productFaqs(accessCopy());
    expect(schema.mainEntity).toHaveLength(faqs.length);
    for (const faq of faqs) {
      expect(schema.mainEntity.some((item: { name: string; acceptedAnswer: { text: string } }) => item.name === faq.q && item.acceptedAnswer.text === faq.a)).toBe(true);
      expect(html).toContain(renderToStaticMarkup(<span>{faq.q}</span>).slice(6, -7));
    }
    vi.stubEnv("APP_URL", "https://example.test");
    expect((await sitemap()).some((entry) => entry.url === "https://example.test/faq")).toBe(true);
  });

  it("reflects the early-access switch instead of promising lifetime access after it closes", () => {
    vi.stubEnv("EARLY_ACCESS_OPEN", "false");
    const html = renderToStaticMarkup(<FaqPage />);
    expect(html).toContain("new pages no longer earn lifetime free access");
    expect(html).not.toContain("Create your page during early access to get lifetime free access");
  });
});
