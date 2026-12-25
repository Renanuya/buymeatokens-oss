import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only works inside Next's build.
vi.mock("next/font/google", () => {
  const font = ({ variable }: { variable: string }) => ({ variable: `font${variable}` });
  return { Inter: font, Inter_Tight: font, JetBrains_Mono: font };
});

import ErrorPage from "../src/app/error";
import GlobalError from "../src/app/global-error";
import { THEME_SCRIPT } from "../src/lib/theme";

describe("the page for a crash", () => {
  it.each([
    ["error.tsx", ErrorPage],
    ["global-error.tsx", GlobalError],
  ])("%s names the tab, offers another try and leads home", (_, Page) => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("<title>Something went wrong · buymeatokens</title>");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Try again<\/button>/);
    expect(html).toMatch(/<a href="\/"[^>]*>Back home<\/a>/);
  });

  it("keeps the footer with the legal links while the layout works", () => {
    expect(renderToStaticMarkup(<ErrorPage />)).toContain('href="/terms"');
  });

  it("brings its own document, fonts and saved theme when the layout is gone", () => {
    const html = renderToStaticMarkup(<GlobalError />);
    expect(html).toMatch(/^<html lang="en" class="font--font-inter font--font-inter-tight font--font-mono-jb"><head>/);
    expect(html).toContain(THEME_SCRIPT);
    expect(html).toContain('<body class="min-h-dvh bg-paper');
  });
});
