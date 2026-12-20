import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Segmented } from "../src/components/readme-preview";

// A radio group has one tab stop: only the selected option is reached with Tab; the others are reached with the arrow keys.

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
