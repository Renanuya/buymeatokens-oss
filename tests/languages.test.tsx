import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { cookies } from "next/headers";
import { describe, expect, it, vi } from "vitest";
import { pickLanguageAction } from "../src/app/language-action";
import { SupportForm } from "../src/app/[username]/support-form";
import { SupportItem } from "../src/components/creator-profile";
import { SiteFooter } from "../src/components/site-footer";
import { timeAgo } from "../src/lib/format";
import { LanguageProvider } from "../src/lib/i18n/client";
import { LANGUAGE_COOKIE, LANGUAGES, pickLanguage, type Language } from "../src/lib/i18n/languages";
import { translationsFor } from "../src/lib/i18n/server";
import { ENGLISH, translator } from "../src/lib/i18n/text";
import { tr } from "../src/lib/i18n/tr";
import { legalCopy } from "../src/lib/legal/copy";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

const others = (Object.keys(LANGUAGES) as Language[]).filter((language) => language !== "en");
const names = (text: string) => [...text.matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]).sort();

describe("which language a visitor gets", () => {
  it.each([
    [undefined, "tr-TR,tr;q=0.9,en-US;q=0.8", "tr"],
    [undefined, "pt-BR", "pt"],
    [undefined, "de-CH", "de"],
    // The first one we have, by weight and not by place.
    [undefined, "ja,fr;q=0.5,es;q=0.7", "es"],
    [undefined, "en-GB,en;q=0.9,tr;q=0.8", "en"],
    [undefined, "tr;q=0,fr;q=0.1", "fr"],
    // Search engines and link previews ask for none.
    [undefined, null, "en"],
    [undefined, "", "en"],
    [undefined, "*", "en"],
    [undefined, "ja,ko;q=0.9", "en"],
    [undefined, "constructor,;;q=x,tr", "tr"],
    // A pick by hand wins, unless it is one we don't have.
    ["en", "tr-TR", "en"],
    ["fr", "tr-TR", "fr"],
    ["xx", "tr-TR", "tr"],
    ["toString", null, "en"],
  ] as const)("picked %s, browser %s: %s", (picked, header, language) => {
    expect(pickLanguage(picked, header)).toBe(language);
  });
});

describe("the translations", () => {
  it.each(others)("%s has every text, filled in with the same values", (language) => {
    const translations = translationsFor(language)!;
    expect(Object.keys(translations).sort()).toEqual(Object.keys(tr).sort());
    for (const [text, translated] of Object.entries(translations)) {
      expect(translated.trim(), text).not.toBe("");
      expect(names(translated), text).toEqual(names(text));
    }
  });

  it("holds no text the site no longer has", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.startsWith(join("lib", "i18n")));
    const code = files.map((f) => readFileSync(join("src", f), "utf8")).join("\n");
    expect(Object.keys(tr).filter((text) => !code.includes(JSON.stringify(text)))).toEqual([]);
  });

  it("fills in what people typed as it is", () => {
    const t = translator("tr", tr);
    expect(t("Back to {name}", { name: "$& {name}" })).toBe("$& {name} sayfasına dön");
    expect(t("Back to {name}")).toBe("{name} sayfasına dön");
    expect(ENGLISH("Back to {name}", { name: "Ada" })).toBe("Back to Ada");
    expect(renderToStaticMarkup(<>{t.rich("{name} bought {tokens}", { name: <b>Ada</b>, tokens: "3M" })}</>)).toBe("<b>Ada</b> 3M aldı");
  });

  it("tells the time in the language", () => {
    const now = Date.UTC(2027, 0, 31, 12);
    const t = translator("tr", tr);
    expect(timeAgo(now - 3 * 3_600_000, now, t)).toBe("3 sa önce");
    expect(timeAgo(now - 60 * 86_400_000, now, t)).toBe("2 Ara 2026");
    expect(timeAgo(now - 60 * 86_400_000, now)).toBe("Dec 2, 2026");
  });
});

describe("a translated page", () => {
  const show = (language: Language, node: React.ReactNode) =>
    renderToStaticMarkup(
      <LanguageProvider language={language} translations={translationsFor(language)}>
        {node}
      </LanguageProvider>,
    );
  const form = (
    <SupportForm username="ada" displayName="Ada Lovelace" avatarUrl={null} cardEnabled paypalEnabled usdcAddress={null} disabledReason={null} />
  );

  it("shows the support card in the visitor's language, and the legal notice as it was written", () => {
    const html = show("tr", form);
    expect(html).toContain("Ada için AI token al");
    expect(html).toContain("$5 ile destekle");
    expect(html).not.toContain("Your name");
    expect(html).toContain(`lang="en"`);
    expect(html).toContain(legalCopy().supporterPaymentNotice);
    expect(show("en", form)).toContain("Buy Ada some AI tokens");
  });

  it("keeps a supporter's own words", () => {
    const html = show("de", <SupportItem name="Grace" units={3} message="Great work" at={Date.now()} />);
    expect(html).toContain("Great work");
    expect(html).toContain("3M KI-Tokens");
    expect(html).toContain("gerade eben");
  });
});

it("offers the languages only where the page is translated", () => {
  const picker = /<select[^>]*aria-label="Language"/;
  expect(renderToStaticMarkup(<SiteFooter />)).not.toMatch(picker);
  expect(renderToStaticMarkup(<SiteFooter languages />)).toMatch(picker);
});

describe("picking a language by hand", () => {
  it("remembers one we have and nothing else", async () => {
    const set = vi.fn();
    vi.mocked(cookies).mockResolvedValue({ set } as never);
    await pickLanguageAction("fr");
    await pickLanguageAction("xx");
    await pickLanguageAction({} as never);
    expect(set.mock.calls.map(([name, value]) => [name, value])).toEqual([[LANGUAGE_COOKIE, "fr"]]);
  });
});
