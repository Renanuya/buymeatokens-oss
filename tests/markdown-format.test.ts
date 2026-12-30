import { describe, expect, it } from "vitest";
import { ARTICLE_TOOLS, markdownEdit } from "../src/lib/markdown-format";

const tool = (name: string) => ARTICLE_TOOLS.flat().find((t) => t.name === name)!;
/** Presses a button with the text between the two bars selected; answers with the new selection in bars. */
function press(name: string, text: string) {
  const start = text.indexOf("|");
  const end = text.lastIndexOf("|") - 1;
  const value = text.replaceAll("|", "");
  const edit = markdownEdit(value, start, Math.max(start, end), tool(name));
  const next = value.slice(0, edit.from) + edit.text + value.slice(edit.to);
  const [a, b] = edit.select;
  return `${next.slice(0, a)}|${next.slice(a, b)}|${next.slice(b)}`;
}

describe("formatting buttons", () => {
  it("wraps the selection, or a sample word when nothing is selected", () => {
    expect(press("Bold", "a |b| c")).toBe("a **|b|** c");
    expect(press("Bold", "a || c")).toBe("a **|bold text|** c");
    expect(press("Link", "see |this|")).toBe("see [|this|](https://)");
  });

  it("formats whole lines, also from the middle of one", () => {
    expect(press("Heading", "one\nmy ti||tle\ntwo")).toBe("one\n|## my title|\ntwo");
    expect(press("Heading", "||")).toBe("|## Heading|");
    expect(press("Numbered list", "|a\nb|")).toBe("|1. a\n2. b|");
  });

  it("takes the format off when pressed again", () => {
    for (const name of ["Bold", "Italic", "Link", "Code", "Heading", "Bulleted list", "Numbered list"]) {
      expect(press(name, press(name, "|text|")), name).toBe("|text|");
    }
    expect(press("Code", press("Code", "|a\nb|"))).toBe("|a\nb|");
  });

  it("makes several lines of code, or code on its own line, a block", () => {
    expect(press("Code", "|a\nb|")).toBe("```\n|a\nb|\n```");
    expect(press("Code", "x\n||")).toBe("x\n```\n|code|\n```");
    expect(press("Code", "run |npm| now")).toBe("run `|npm|` now");
  });
});
