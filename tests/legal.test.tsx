import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { sectionBeingRead } from "../src/components/legal-contents";
import { LegalMarkdown, legalPageParts } from "../src/components/legal-document";
import { LegalFooter } from "../src/components/legal-footer";
import { CreatorPaymentNotice, SupporterPaymentNotice, UsdcNetworkWarning } from "../src/components/payment-notices";
import { SiteFooter } from "../src/components/site-footer";
import TaxesFaqPage from "../src/app/faq/taxes/page";
import PrivacyPage from "../src/app/privacy/page";
import TermsPage from "../src/app/terms/page";
import { LEGAL, TERMS_VERSION, legalValue, type LegalConfig } from "../src/lib/legal/config";
import { legalCopy, templateText } from "../src/lib/legal/copy";
import { fillPlaceholders, getLegalDocument, unfilledPlaceholders } from "../src/lib/legal/documents";

const ROOT = join(__dirname, "..");
const PLACEHOLDERS = [
  "LEGAL_LAST_UPDATED",
  "PRIVACY_LAST_UPDATED",
  "CONTACT_EMAIL",
  "GOVERNING_LAW_TEXT",
  "LOG_RETENTION_DAYS",
  "ACCOUNT_DELETE_DAYS",
  "HOSTING_PROVIDERS_TEXT",
  "AI_PROVIDERS_TEXT",
];

// The notices must stay word for word as the legal brief wrote them.
const BRIEF = {
  footer:
    "buymeatokens does not hold, process or pay out supporter money. Payments go directly from the supporter to the creator through the creator's own PayPal, Stripe or USDC account. Creators are responsible for any taxes, declarations or invoices that apply to what they receive under the law where they live. We do not give tax or legal advice.",
  creator: "You receive support directly in your own account. You are responsible for reporting and paying any taxes on it.",
  supporter:
    "You are sending support directly to this creator. buymeatokens does not receive or hold your payment. Payments are generally non-refundable, and USDC transfers cannot be reversed.",
  usdc: "Send USDC on the Base network only. Sending on another network can lose your funds permanently. Check the address before you send.",
  consentTerms:
    "I have read the Terms of Service and Privacy Policy. I understand that I am responsible for reporting and paying any taxes on the support I receive, and that buymeatokens does not withhold, collect or report tax on my behalf.",
  consentAge: "I am at least 18 years old.",
};

const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");

function files(dir: string, match: (path: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path, match) : match(path) ? [path] : [];
  });
}

describe("legal config", () => {
  it("lists every placeholder in one config file, with the owner's values filled in", () => {
    expect(Object.keys(LEGAL).sort()).toEqual([...PLACEHOLDERS].sort());
    for (const name of PLACEHOLDERS) expect(LEGAL[name as keyof LegalConfig]).not.toBeNull();
    expect(LEGAL.CONTACT_EMAIL).toBe("privacy@buymeatokens.com");
    expect(TERMS_VERSION).toBe("2026-11-25");
  });

  it("shows unset values as their visible placeholder", () => {
    expect(legalValue("CONTACT_EMAIL", { ...LEGAL, CONTACT_EMAIL: null })).toBe("[CONTACT_EMAIL]");
    expect(legalValue("LOG_RETENTION_DAYS")).toBe("90");
  });
});

describe("/terms and /privacy", () => {
  it("publish the Terms with every numbered section and the configured values", () => {
    const doc = getLegalDocument("terms");
    expect(doc.title).toBe("Terms of Service");
    for (const heading of [
      "## 1. What buymeatokens is",
      "## 2. Accounts",
      "## 3. How payments work",
      "## 4. Support is voluntary",
      "## 5. Taxes",
      "## 6. Fees",
      "## 7. Acceptable use",
      "## 8. Content and links",
      "## 9. Disclaimer and limit of liability",
      "## 10. Changes and contact",
    ]) {
      expect(doc.markdown).toContain(heading);
    }
    expect(unfilledPlaceholders(doc.markdown)).toEqual([]);
    expect(doc.markdown).toContain("buymeatokens.com is operated by Ali Renan Uyanık, an individual based in Turkey");
    expect(doc.markdown).toContain("Last updated: November 25, 2026.");
    expect(doc.markdown).toContain(
      "Governing law and courts: the laws of the Republic of Türkiye; the courts and enforcement offices of Istanbul have jurisdiction. If you are a consumer, this does not take away the protection that the mandatory laws of your country of residence give you. Contact: privacy@buymeatokens.com.",
    );
    // A value taken out of the config shows as its placeholder again instead of disappearing.
    const unset = Object.fromEntries(PLACEHOLDERS.map((name) => [name, null])) as unknown as LegalConfig;
    expect(unfilledPlaceholders(getLegalDocument("terms", "en", unset).markdown)).toEqual([
      "LEGAL_LAST_UPDATED",
      "GOVERNING_LAW_TEXT",
      "CONTACT_EMAIL",
    ]);
  });

  it("publish the Privacy Policy with its table and the configured values", () => {
    const doc = getLegalDocument("privacy");
    expect(doc.title).toBe("Privacy Policy");
    for (let i = 1; i <= 9; i++) expect(doc.markdown).toMatch(new RegExp(`^## ${i}\\. `, "m"));
    expect(unfilledPlaceholders(doc.markdown)).toEqual([]);
    expect(doc.markdown).toContain("then remove it within 30 days");
    expect(doc.markdown).toContain("Technical logs are kept for 90 days.");
    expect(doc.markdown).toContain("Last updated: December 26, 2026.");
    expect(doc.markdown).toContain(
      "Hosting, database and email providers process data for us under their own terms: Vercel (hosting and visit counts), Supabase (database) and Mailjet (email delivery).",
    );
    expect(doc.markdown).toContain(
      "are sent to Groq to draft their project description. Without a GitHub repository, the project name, link and " +
        "token use they saved for their public page are sent instead. No account data is sent with it.",
    );
    expect(doc.markdown).toContain("send you account emails: a welcome, at most one setup reminder, and an email when someone supports you");
    expect(doc.markdown).toContain("- We do not use advertising tools. The only outside analytics tool is Vercel Web Analytics");
    expect(doc.markdown).toContain("we do not send visits to creator pages, the dashboard or private links");
    expect(doc.markdown).toContain("No cookies are used and no IP address is stored");
    expect(doc.markdown).not.toContain("analytics providers");
    const html = renderToStaticMarkup(<LegalMarkdown>{doc.markdown}</LegalMarkdown>);
    expect(html).toContain("<h1");
    expect(html).toContain("<table");
    expect(html).toContain('href="mailto:privacy@buymeatokens.com"');
    expect(html).not.toMatch(/\[[A-Z_]+\]/);
    const unset = Object.fromEntries(PLACEHOLDERS.map((name) => [name, null])) as unknown as LegalConfig;
    expect(unfilledPlaceholders(getLegalDocument("privacy", "en", unset).markdown).sort()).toEqual(
      ["ACCOUNT_DELETE_DAYS", "AI_PROVIDERS_TEXT", "CONTACT_EMAIL", "HOSTING_PROVIDERS_TEXT", "LOG_RETENTION_DAYS", "PRIVACY_LAST_UPDATED"].sort(),
    );
  });

  it("fill a placeholder only from the config, leaving the others visible", () => {
    const filled = fillPlaceholders("Contact: [CONTACT_EMAIL]. Logs: [LOG_RETENTION_DAYS] days. [UNKNOWN]", {
      ...LEGAL,
      CONTACT_EMAIL: "legal@example.com",
      LOG_RETENTION_DAYS: null,
    });
    expect(filled).toBe("Contact: legal@example.com. Logs: [LOG_RETENTION_DAYS] days. [UNKNOWN]");
  });

  it("render the Taxes FAQ with its five questions and a link to the dashboard", () => {
    const html = renderToStaticMarkup(<TaxesFaqPage />);
    for (const q of [
      "Who pays tax on support?",
      "Do I have to declare it?",
      "Do I need to open a company?",
      "Can I get my records?",
      "What should I do?",
    ]) {
      expect(html).toContain(q);
    }
    expect(text(html)).toContain(
      "Yes. Download your payment history as a CSV from your dashboard and keep it for your own accounting.",
    );
    expect(html).toContain('href="/dashboard/account"');
    const article = html.slice(html.indexOf("<article"), html.indexOf("</article>"));
    expect(article).not.toMatch(/https?:\/\/(?!buymeatokens)/); // no third-party tax guides (the site footer may link out)
  });
});

describe("the layout of the legal pages", () => {
  const pages = [
    { path: "/terms", html: renderToStaticMarkup(<TermsPage />) },
    { path: "/privacy", html: renderToStaticMarkup(<PrivacyPage />) },
    { path: "/faq/taxes", html: renderToStaticMarkup(<TaxesFaqPage />) },
  ];
  const article = (html: string) => html.slice(html.indexOf("<article"), html.indexOf("</article>"));
  /** What the page says without its navigation: the tabs and the contents list. */
  const words = (html: string) =>
    text(article(html).replace(/<nav[\s\S]*?<\/nav>|<details[\s\S]*?<\/details>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

  it("shows every word of the Terms and the Privacy Policy, in the same order as the dialog", () => {
    for (const [i, kind] of (["terms", "privacy"] as const).entries()) {
      const whole = renderToStaticMarkup(<LegalMarkdown>{getLegalDocument(kind).markdown}</LegalMarkdown>);
      expect(words(pages[i].html)).toBe(`Legal · Version ${TERMS_VERSION} ${words(`<article>${whole}</article>`)}`);
    }
  });

  it("shows the Taxes FAQ's title, questions and answers in order", () => {
    const { title, entries } = legalCopy().taxesFaq;
    const answers = entries.map(({ q, a }) => `${q} ${templateText(a, legalCopy().links)}`);
    expect(words(pages[2].html)).toBe(["Legal", title, ...answers].join(" "));
  });

  it("has one title, tabs that mark the open page, and a contents list whose links all lead to a section", () => {
    for (const { path, html } of pages) {
      expect(html.match(/<h1/g)).toHaveLength(1);
      const tabs = /<nav aria-label="Legal pages"[\s\S]*?<\/nav>/.exec(html)![0];
      for (const href of ["/terms", "/privacy", "/faq/taxes"]) expect(tabs).toContain(`href="${href}"`);
      expect(/<a[^>]*aria-current="page"[^>]*>/.exec(tabs)![0]).toContain(`href="${path}"`);

      const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((match) => match[1]);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThanOrEqual(5);
      const lists = [/<nav aria-label="On this page"[\s\S]*?<\/nav>/, /<details[\s\S]*?<\/details>/].map((re) => re.exec(article(html))![0]);
      for (const list of lists) expect([...list.matchAll(/href="#([^"]+)"/g)].map((match) => match[1])).toEqual(ids);
    }
  });

  it("keeps the sections' existing addresses and links to each of them from its heading", () => {
    for (const [i, id] of [[0, "1-what-buymeatokens-is"], [0, "10-changes-and-contact"], [1, "2-what-we-collect"], [2, "who-pays-tax-on-support"]] as const) {
      expect(pages[i].html).toMatch(new RegExp(`<h2 id="${id}">[^<]+</h2><a href="#${id}"`));
    }
  });

  // A phone stacks the rows, so each cell has to say which column it is from.
  it("names the column of every cell in the Privacy table, on the page and in the consent dialog", () => {
    const dialog = renderToStaticMarkup(<LegalMarkdown newTabLinks>{legalPageParts(getLegalDocument("privacy")).body}</LegalMarkdown>);
    for (const html of [pages[1].html, dialog]) {
      const cells = [...html.matchAll(/<td[^>]*data-label="([^"]+)"/g)].map((match) => match[1]);
      expect(cells).toHaveLength(21);
      expect(cells.slice(0, 3)).toEqual(["Who", "Data", "Why"]);
      expect(html).toContain('<table role="table">');
    }
    expect(dialog).not.toMatch(/href="#/);
  });

  it("stacks the table on a phone wherever the text is shown", () => {
    const css = readFileSync(join(ROOT, "src/components/legal-document.module.css"), "utf8");
    const phone = css.slice(css.indexOf("@media screen and (max-width: 640px)"), css.indexOf("@media (prefers-reduced-motion"));
    expect(phone).toContain(".tables.tables td { display: block; }");
    expect(phone).not.toContain(".prose");
    for (const page of [true, false]) expect(renderToStaticMarkup(<LegalMarkdown page={page}>text</LegalMarkdown>)).toMatch(/^<div class="legal-prose [^"]*tables/);
  });

  it("shows the consent dialog the text without its title, which the dialog's bar already has", () => {
    const step = readFileSync(join(ROOT, "src/app/onboarding/[step]/page.tsx"), "utf8");
    for (const kind of ["terms", "privacy"] as const) {
      expect(step).toContain(`{legalPageParts(getLegalDocument("${kind}")).body}`);
      const doc = getLegalDocument(kind);
      expect(legalPageParts(doc).body.trim()).toBe(doc.markdown.replace(`# ${doc.title}`, "").trim());
    }
  });
});

describe("the section marked in the contents list", () => {
  /** What is marked at each scroll position, for headings at these places on the page. */
  const marks = (places: number[], scrollable: number, height = 900) =>
    Array.from({ length: scrollable + 1 }, (_, scrolled) =>
      sectionBeingRead(places.map((place, i) => ({ id: String(i + 1), top: place - scrolled })), { scrolled, scrollable, height }));

  it("is each one in turn, up to the last, when the last sections can't reach the top", () => {
    // About the Taxes FAQ at 1440x900.
    const seen = marks([380, 520, 700, 840, 980], 540);
    expect(seen[0]).toBeNull();
    expect([...new Set(seen)]).toEqual([null, "1", "2", "3", "4", "5"]);
    expect(seen.at(-1)).toBe("5");
  });

  it("is the one at the top of the window in the rest of a long page", () => {
    const seen = marks([400, 1400, 2400, 5000, 5200, 5300], 4600);
    expect([seen[279], seen[280], seen[1279], seen[1280], seen[2280]]).toEqual([null, "1", "1", "2", "3"]);
    expect(seen.at(-1)).toBe("6");
  });

  it("is none on a page that doesn't scroll and has no heading near the top", () => {
    expect(marks([300, 500], 0)).toEqual([null]);
  });
});

describe("notices", () => {
  it("keep the exact wording", () => {
    const copy = legalCopy();
    expect(copy.footerNotice).toBe(BRIEF.footer);
    expect(copy.creatorPaymentNotice).toBe(BRIEF.creator);
    expect(copy.supporterPaymentNotice).toBe(BRIEF.supporter);
    expect(copy.usdcNetworkWarning).toBe(BRIEF.usdc);
    expect(templateText(copy.consentTerms, { terms: "Terms of Service", privacy: "Privacy Policy" })).toBe(BRIEF.consentTerms);
    expect(copy.consentAge).toBe(BRIEF.consentAge);
  });

  it("render as visible text, not tooltips", () => {
    for (const [node, expected] of [
      [<CreatorPaymentNotice key="c" />, BRIEF.creator],
      [<SupporterPaymentNotice key="s" />, BRIEF.supporter],
      [<UsdcNetworkWarning key="u" />, BRIEF.usdc],
    ] as const) {
      const html = renderToStaticMarkup(node);
      expect(text(html)).toContain(expected);
      expect(html).not.toContain("title=");
    }
    expect(renderToStaticMarkup(<CreatorPaymentNotice />)).toContain('href="/faq/taxes"');
  });
});

describe("footer", () => {
  it("carries Terms, Privacy, Taxes and the notice", () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/faq/taxes"');
    expect(text(html)).toContain(BRIEF.footer);
  });

  it("is one design, whichever name a page imports it by, with the page's own line at the end", () => {
    expect(LegalFooter).toBe(SiteFooter);
    expect(text(renderToStaticMarkup(<SiteFooter lead={<span>Picture credits</span>} />))).toContain("Picture credits");
  });

  it("is on every page: each page or one of its layouts renders a footer", () => {
    const app = join(ROOT, "src", "app");
    // The stream alerts widget is a transparent OBS browser source: no site chrome on purpose.
    // The admin area has a frame of its own and only admins ever see it.
    const pages = files(app, (p) => (/[/\\]page\.tsx$/.test(p) || /[/\\]not-found\.tsx$/.test(p)) && !/[/\\](alerts|admin)[/\\]/.test(p));
    const hasFooter = (source: string) => /<(SiteFooter|LegalFooter|LegalPage)\b/.test(source);
    const missing = pages.filter((page) => {
      if (hasFooter(readFileSync(page, "utf8"))) return false;
      for (let dir = dirname(page); dir.startsWith(app); dir = dirname(dir)) {
        try {
          if (hasFooter(readFileSync(join(dir, "layout.tsx"), "utf8"))) return false;
        } catch {
          // no layout at this level
        }
      }
      return true;
    });
    expect(missing.map((p) => relative(ROOT, p))).toEqual([]);
    expect(pages.length).toBeGreaterThan(15);
  });
});

describe("wording rules", () => {
  // Every text a visitor can read: components, pages, emails, the legal texts and the blog.
  const userFacing = [
    ...files(join(ROOT, "src"), (p) => /\.(tsx?|md)$/.test(p)),
    ...files(join(ROOT, "content"), (p) => p.endsWith(".md")),
  ];

  it("never claims to handle taxes or invoices for anyone", () => {
    const banned = [
      /we handle your taxes/i,
      /tax[- ]free/i,
      /we report to the tax office for you/i,
      /we issue invoices for you/i,
      /your income is not taxable/i,
    ];
    const hits = userFacing.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return banned.filter((re) => re.test(source)).map((re) => `${relative(ROOT, file)}: ${re}`);
    });
    expect(hits).toEqual([]);
  });

  it("doesn't ask Stripe to show a Donate button", () => {
    expect(readFileSync(join(ROOT, "src", "lib", "stripe.ts"), "utf8")).not.toMatch(/submit_type:\s*"donate"/);
  });
});
