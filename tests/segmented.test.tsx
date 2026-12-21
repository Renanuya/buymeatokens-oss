import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { nextSegmentedIndex, Segmented } from "../src/components/readme-preview";

// A radio group has one tab stop: only the selected option is reached with Tab; the others are reached with the arrow keys.

describe("nextSegmentedIndex", () => {
  it("moves forward with Right and Down and back with Left and Up", () => {
    expect(nextSegmentedIndex(0, "ArrowRight", 3)).toBe(1);
    expect(nextSegmentedIndex(1, "ArrowDown", 3)).toBe(2);
    expect(nextSegmentedIndex(2, "ArrowLeft", 3)).toBe(1);
    expect(nextSegmentedIndex(1, "ArrowUp", 3)).toBe(0);
  });

  it("wraps from the last option to the first and from the first to the last", () => {
    expect(nextSegmentedIndex(2, "ArrowRight", 3)).toBe(0);
    expect(nextSegmentedIndex(2, "ArrowDown", 3)).toBe(0);
    expect(nextSegmentedIndex(0, "ArrowLeft", 3)).toBe(2);
    expect(nextSegmentedIndex(0, "ArrowUp", 3)).toBe(2);
  });

  it("ignores other keys", () => {
    expect(nextSegmentedIndex(0, "Tab", 3)).toBeUndefined();
    expect(nextSegmentedIndex(0, "Enter", 3)).toBeUndefined();
    expect(nextSegmentedIndex(0, "constructor", 3)).toBeUndefined();
  });
});

describe("Segmented", () => {
  it("gives only the selected radio a tab stop", () => {
    const html = renderToStaticMarkup(
      <Segmented
        label="Badge shape"
        value="button"
        options={[
          { key: "button", label: "Button" },
          { key: "flat", label: "Flat" },
          { key: "plain", label: "Plain" },
        ]}
        onChange={() => {}}
      />,
    );
    const radios = html.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];
    const tabIndexes = radios.map((tag) => tag.match(/tabindex="(-?\d+)"/)?.[1]);
    expect(tabIndexes).toEqual(["0", "-1", "-1"]);
  });
});
