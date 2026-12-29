import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALLOWED, RULES, formatBaseline, runCheck, scanUi, uiUses } from "../scripts/check-ui.mjs";

const rules = (source, file) => uiUses(source, file).map((use) => use.rule);

describe("what counts as hand-written", () => {
  it.each([
    ["button-override", '<Link className="btn-dark h-11">Go</Link>'],
    ["button-override", '<Link className="btn-line sm:px-4">Go</Link>'],
    ["button-override", '<Link className="btn-iris text-note">Go</Link>'],
    ["button-override", 'const x = `${primary ? "btn-dark" : "btn-line"} h-12 w-full`;'],
    ["raw-button", '<button type="button">Go</button>'],
    ["hand-written-pill", '<Link href="/" className="rounded-full border border-line px-4">Go</Link>'],
    ["hand-written-pill", '<a className={`rounded-full px-4 ${on ? "bg-action" : "bg-tile"}`}>Go</a>'],
    ["hand-written-card", '<div className="mt-4 rounded-dialog border border-line bg-surface p-5" />'],
    ["hand-written-card", '<div className="rounded-panel border border-line bg-surface" />'],
    ["arbitrary-text-size", '<p className="sm:text-[13px]" />'],
    ["arbitrary-text-size", '<p className="[font-size:13px]" />'],
    ["arbitrary-color", '<p className="text-[#ff0000]" />'],
    ["arbitrary-color", '<p className="hover:!bg-[rgb(0_0_0/50%)]" />'],
    ["palette-color", '<p className="bg-emerald-500/20" />'],
    ["palette-color", '<p className="dark-theme:border-t-red-300" />'],
    ["arbitrary-color", 'const x = "#5b6cf2";'],
    ["faded-color", '<p className="text-white" />'],
    ["faded-color", '<p className="hover:bg-black/40" />'],
    ["faded-color", '<p className="text-ink/75" />'],
    ["off-scale", '<p className="text-3xl" />'],
    ["off-scale", '<p className="sm:rounded-2xl" />'],
    ["off-scale", '<p className="rounded" />'],
    ["off-scale", '<p className="shadow-lg" />'],
    ["off-scale", '<p className="tracking-tight" />'],
    ["icon-size", '<SolidGlyph name="x" className="size-3.5" />'],
    ["icon-size", '<ArrowUpRight className={`${wide ? "size-6" : "size-4"} shrink-0`} />'],
    ["arbitrary-radius", '<p className="[&>li:first-child>a]:rounded-t-[14px]" />'],
    ["arbitrary-shadow", '<p className="shadow-[0_1px_3px_rgba(28,28,30,0.12)]" />'],
    ["arbitrary-tracking", '<p className="tracking-[-0.03em]" />'],
    ["arbitrary-z-index", '<p className="z-[100]" />'],
    ["arbitrary-easing", '<p className="ease-[cubic-bezier(0.2,0.7,0.2,1)]" />'],
  ])("%s: %s", (rule, source) => {
    expect(rules(source)).toEqual([rule]);
  });

  it.each([
    ["shared classes with layout", '<Link className="btn-dark btn-md mt-4 w-full gap-2 self-start">Go</Link>'],
    ["layout in brackets", '<p className="grid-cols-[1fr_auto] w-[calc(100%-2rem)] max-w-[40rem] border-[1.5px] leading-[1.1]" />'],
    ["tokens", '<p className="text-note tracking-heading rounded-panel shadow-raised bg-dot-on text-on-primary z-10" />'],
    ["the site's own steps", '<p className="text-2xl/tight sm:text-title rounded-t-xl shadow-none tracking-normal ring-focus/15 bg-scrim/45 w-1/2" />'],
    ["icons of 12, 16 and 20px", '<><SolidGlyph className="size-3 sm:size-4" /><Spinner className="size-5" /><img className="size-14" /></>'],
    ["words that are also classes", 'const x = "a rounded shadow", y = "issue #847";'],
    ["a round picture", '<img className="rounded-full border border-line" />'],
    ["a pill that isn't a control", '<span className="rounded-full bg-tile px-3">New</span>'],
    ["a generated class name", "const x = `h-${size} bg-${tone}`;"],
    ["text on the page", "<p>Don't write text- [13px] // or <b>bg-emerald</b></p>"],
  ])("allows %s", (_, source) => {
    expect(rules(source)).toEqual([]);
  });

  it("ignores comments, but not code that looks like one", () => {
    expect(rules(`
      // <button className="text-[13px]">
      /* <button className="bg-red-500"> */
      const a = <div>{/* <button className="z-[9]" /> */}</div>;
      const url = "https://example.com"; const b = "text-[13px]";
      const c = <p>https://example.com <b className="z-[9]" /></p>;
    `)).toEqual(["arbitrary-text-size", "arbitrary-z-index"]);
  });

  it("isn't thrown off by quotes in text, regular expressions, generics or nested templates", () => {
    expect(rules(`
      const quote = /["'\`/]/g, half = (a + b) / 2;
      type Run = <T>(job: (done: () => void) => Promise<T>) => void;
      const same = <const T extends string>(x: T) => x;
      const pick = <T,>(items: T[]) => items.find((x) => x! < 3);
      const a = <Row<string> icon={<i className="z-[1]" />} onClick={() => { if (a > b) go(); }}>{name}'s page, it's "here</Row>;
      const b = \`a \${c ? \`b \${"tracking-[1px]"}\` : ""} text-[9px]\`;
      const d = <button />;
    `)).toEqual(["arbitrary-z-index", "arbitrary-tracking", "arbitrary-text-size", "raw-button"]);
  });

  it("gives the right line, with Windows line endings too", () => {
    const source = '<p\n  className={`a\n    ${b}\n    text-[13px]`}\n/>;\n<button />';
    const expected = [{ rule: "arbitrary-text-size", line: 4, value: "text-[13px]" }, { rule: "raw-button", line: 6, value: "<button>" }];
    expect(uiUses(source)).toEqual(expected);
    expect(uiUses(source.replaceAll("\n", "\r\n"))).toEqual(expected);
  });

  it("lets the shared components, and only them, write a button by hand", () => {
    const source = '<button className="rounded-full bg-action px-4 text-[13px]" />';
    expect(rules(source, "src/components/ui/button.tsx")).toEqual(["arbitrary-text-size"]);
    expect(rules(source, "src\\components\\ui\\button.tsx")).toEqual(["arbitrary-text-size"]);
    expect(rules(source, "src/components/button.tsx")).toEqual(["raw-button", "hand-written-pill", "arbitrary-text-size"]);
  });

  it("allows the listed exceptions, by exact value where one is given", () => {
    const source = '<p className="bg-[#0052ff] bg-[#0052fe]" />';
    expect(uiUses(source, "src/app/[username]/usdc-pay.tsx").map((use) => use.value)).toEqual(["bg-[#0052fe]"]);
    expect(rules(source, "src/app/admin/emails/page.tsx")).toHaveLength(2);
    expect(rules(source, "src/lib/palette.ts")).toHaveLength(2);
    expect(rules('const x = "#5b6cf2";', "src/lib/palette.ts")).toEqual([]);
    for (const entry of ALLOWED) {
      expect(entry.reason).toBeTruthy();
      for (const rule of entry.rules) expect(RULES).toHaveProperty(rule);
    }
  });

  it("lets a counted exception through only that many times", () => {
    const file = "src/app/[username]/support-form.tsx";
    expect(rules("<button />", file)).toEqual([]);
    expect(rules("<p>\n<button />\n<button />\n</p>", file)).toEqual(["raw-button"]);
    // Every file starts its own count.
    expect(rules("<button />", file)).toEqual([]);
  });
});

describe("CSS files", () => {
  const css = (source, file = "src/components/a.module.css") => rules(source, file);

  it("finds values that belong in the theme", () => {
    expect(css(`
      .a { color: #fff; border: 1px solid rgb(0 0 0 / 10%); font-size: 13px; }
      .b { border-radius: 14px; box-shadow: 0 1px 2px var(--color-ink); letter-spacing: -0.02em }
    `)).toEqual(["arbitrary-color", "arbitrary-color", "arbitrary-text-size", "arbitrary-radius", "arbitrary-shadow", "arbitrary-tracking"]);
  });

  it("allows tokens, relative sizes and comments, and leaves the theme itself out", () => {
    expect(css(`
      /* color: #fff; */
      .a { color: var(--color-ink); font-size: var(--text-sm); border-radius: var(--radius-xl); box-shadow: var(--shadow-card); }
      .b { font-size: 0.85em; border-radius: 50%; letter-spacing: normal; box-shadow: none; background: color-mix(in srgb, var(--color-ink) 5%, transparent); }
    `)).toEqual([]);
    expect(css(".a { color: #fff; }", "src/app/theme.css")).toEqual([]);
    expect(uiUses(".a {\n  color: #fff;\n}", "src/a.css")).toEqual([{ rule: "arbitrary-color", line: 2, value: "color: #fff" }]);
  });
});

describe("the ratchet", () => {
  const BASELINE = "scripts/ui-baseline.json";
  let root;
  const write = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  const baseline = () => readFileSync(join(root, BASELINE), "utf8");
  const run = (...args) => runCheck(args, root);

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "ui-policy-"));
    write("src/b.tsx", '<p className="text-[13px]" />;\n<p className="text-[15px]" />;\n<button />');
    write("src/app/[name]/a.tsx", '<p className="z-[5]" />');
    write("src/clean.tsx", "<p />");
    write(BASELINE, "{}\n");
    expect(run("--update", "--allow-increase").code).toBe(0);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("writes one sorted line per file, and passes while nothing changes", () => {
    expect(baseline()).toBe(
      '{\n  "src/app/[name]/a.tsx": { "arbitrary-z-index": 1 },\n  "src/b.tsx": { "arbitrary-text-size": 2, "raw-button": 1 }\n}\n',
    );
    expect(run().code).toBe(0);
    writeFileSync(join(root, BASELINE), baseline().replaceAll("\n", "\r\n"));
    expect(run().code).toBe(0);
    expect(run("--update").output).toMatch(/already up to date/);
    expect(formatBaseline({})).toBe("{}\n");
  });

  it("fails on a new use, with every place in that file, the rule and what to use instead", () => {
    write("src/b.tsx", '<p className="text-[13px]" />;\n<p className="text-[15px]" />;\n<button />;\n<p className="text-[17px]" />');
    const { code, output } = run();
    expect(code).toBe(1);
    for (const part of ["src/b.tsx:1: text-[13px]", "src/b.tsx:4: text-[17px]", "arbitrary-text-size", "3, was 2", "text-note", "docs/design-system.md"]) {
      expect(output).toContain(part);
    }
    expect(output).not.toContain("raw-button");
  });

  it("fails on a use in a new file, even when another file improved", () => {
    write("src/b.tsx", "<p />");
    write("src/new.tsx", "<button />");
    expect(run().code).toBe(1);
    expect(run().output).toContain("src/new.tsx:1: <button>");
  });

  it("asks for --update when a count falls, and then holds the lower count", () => {
    const before = '<p className="text-[13px]" />;\n<button />';
    write("src/b.tsx", before);
    const { code, output } = run();
    expect(code).toBe(1);
    expect(output).toContain("npm run check:ui -- --update");
    expect(output).toContain("arbitrary-text-size 2 -> 1");
    expect(run("--update").code).toBe(0);
    expect(run().code).toBe(0);
    write("src/b.tsx", `${before};\n<p className="text-[15px]" />`);
    expect(run().code).toBe(1);
  });

  it("drops a file from the baseline once it is clean or gone", () => {
    write("src/b.tsx", "<p />");
    unlinkSync(join(root, "src/app/[name]/a.tsx"));
    expect(run("--update").code).toBe(0);
    expect(baseline()).toBe("{}\n");
  });

  it("won't save a higher count without --allow-increase, not even the falls beside it", () => {
    const saved = baseline();
    write("src/app/[name]/a.tsx", "<p />");
    write("src/b.tsx", '<p className="text-[13px]" />;\n<p className="text-[15px]" />;\n<button />;\n<button />');
    const refused = run("--update");
    expect(refused.code).toBe(1);
    expect(refused.output).toContain("Nothing was saved");
    expect(baseline()).toBe(saved);
    expect(run("--update", "--allow-increase").code).toBe(0);
    expect(run().code).toBe(0);
  });

  it("explains a missing or damaged baseline instead of starting over", () => {
    writeFileSync(join(root, BASELINE), `<<<<<<< HEAD\n${baseline()}`);
    expect(run("--update", "--allow-increase")).toMatchObject({ code: 1, output: expect.stringContaining("damaged") });
    unlinkSync(join(root, BASELINE));
    expect(run()).toMatchObject({ code: 1, output: expect.stringContaining("missing") });
    expect(run("--update").code).toBe(1);
  });

  it("refuses options it doesn't know", () => {
    expect(run("--updaet").code).toBe(2);
    expect(run("--allow-increase").code).toBe(2);
  });

  it("prints totals per rule", () => {
    const { code, output } = run("--summary");
    expect(code).toBe(0);
    expect(output).toContain("| arbitrary-text-size | 2 | 1 |");
    expect(output).toContain("| **Total** | **4** | **2** |");
  });

  it("says so when a file can't be followed, and never opens files outside src or .env files", () => {
    for (const file of [".env.local", "src/.env.ts", ".next/a.tsx", "node_modules/a.tsx"]) write(file, "<button />");
    expect([...scanUi(root).files.keys()]).toEqual(["src/app/[name]/a.tsx", "src/b.tsx"]);
    write("src/broken.tsx", "\n<p>");
    expect(run()).toMatchObject({ code: 1, output: expect.stringContaining("src/broken.tsx:2:") });
  });

  it("works from the command line", () => {
    const script = fileURLToPath(new URL("../scripts/check-ui.mjs", import.meta.url));
    copyFileSync(script, join(root, "scripts/check-ui.mjs"));
    const cli = () => spawnSync(process.execPath, [join(root, "scripts/check-ui.mjs")], { encoding: "utf8", windowsHide: true });
    expect(cli()).toMatchObject({ status: 0, stdout: expect.stringContaining("passed") });
    write("src/new.tsx", "<button />");
    expect(cli()).toMatchObject({ status: 1, stderr: expect.stringContaining("src/new.tsx:1") });
  });
});
