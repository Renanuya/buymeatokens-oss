import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HERO_TITLE_SIZE, HomeHero } from "../src/components/home-hero";
import { Preloader } from "../src/components/preloader";
import { INTRO_KEY, INTRO_SCRIPT, introAlreadyPlayed, markIntroPlayed } from "../src/lib/intro";

// The intro plays on the first visit only: a reload, a new tab, a full page load or a client-side navigation never replays it.

afterEach(() => vi.unstubAllGlobals());

/** Runs the <head> script against a fake document and storage, and returns the classes it put on <html>. */
function runHeadScript(storage: Pick<Storage, "getItem">): string[] {
  const classes = new Set<string>();
  const document = { documentElement: { classList: { add: (...names: string[]) => names.forEach((n) => classes.add(n)) } } };
  new Function("document", "localStorage", INTRO_SCRIPT)(document, storage);
  return [...classes];
}

const memoryStorage = (values: Record<string, string> = {}) => ({
  getItem: (k: string) => values[k] ?? null,
  setItem: (k: string, v: string) => void (values[k] = v),
});
const blockedStorage = {
  getItem: () => {
    throw new DOMException("blocked", "SecurityError");
  },
  setItem: () => {
    throw new DOMException("blocked", "SecurityError");
  },
};

describe("Preloader", () => {
  it("is in the server HTML, so hydration matches whatever the browser remembers", () => {
    expect(renderToStaticMarkup(<Preloader sizeClass="" />)).toContain("preloader");
  });

  it("shows the headline's coin at the headline's size, so it can land there without a jump", () => {
    const loading = renderToStaticMarkup(<Preloader sizeClass={HERO_TITLE_SIZE} />);
    const hero = renderToStaticMarkup(<HomeHero creators={[]} />);
    expect(loading).toContain(HERO_TITLE_SIZE);
    expect(hero.match(/<h1\b[^>]*>/)?.[0]).toContain(HERO_TITLE_SIZE);

    const css = readFileSync("src/components/flippable-token.module.css", "utf8");
    const box = (selector: string) =>
      `\n${css}`.split(`\n${selector} {`)[1].split("}")[0].match(/(?:min-)?(?:width|height): [^;]+/g);
    expect(box(".introCoin")).toEqual(box(".button"));
  });
});

describe("the <head> script", () => {
  it("hides the intro and lets the hero start when it already played on an earlier visit", () => {
    expect(runHeadScript(memoryStorage({ [INTRO_KEY]: "1" }))).toEqual(["bmt-intro-seen", "bmt-ready"]);
  });

  it("does nothing on a first visit", () => {
    expect(runHeadScript(memoryStorage())).toEqual([]);
  });

  it("does nothing, and doesn't throw, when storage is blocked", () => {
    expect(runHeadScript(blockedStorage)).toEqual([]);
  });
});

describe("the flag", () => {
  const html = (classes: string[] = []) => ({ documentElement: { classList: { contains: (c: string) => classes.includes(c) } } });

  it("is set when the intro has played and read back on the next load", () => {
    const storage = memoryStorage();
    vi.stubGlobal("document", html());
    vi.stubGlobal("localStorage", storage);
    expect(introAlreadyPlayed()).toBe(false);
    markIntroPlayed();
    expect(introAlreadyPlayed()).toBe(true);
  });

  it("counts an intro that played earlier in this document", () => {
    vi.stubGlobal("document", html(["bmt-ready"]));
    vi.stubGlobal("localStorage", memoryStorage());
    expect(introAlreadyPlayed()).toBe(true);
  });

  it("survives blocked storage", () => {
    vi.stubGlobal("document", html());
    vi.stubGlobal("localStorage", blockedStorage);
    expect(() => markIntroPlayed()).not.toThrow();
    expect(introAlreadyPlayed()).toBe(false);
  });
});
