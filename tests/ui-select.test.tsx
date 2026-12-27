import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Select } from "../src/components/ui/select";

const attr = (html: string, tag: string, name: string) =>
  html.match(new RegExp(`<${tag}\\b[^>]*?\\s${name}="([^"]*)"`))?.[1];

describe("Select", () => {
  it("draws the site's arrow in place of the browser's, and keeps the layout classes off the field", () => {
    const html = renderToStaticMarkup(
      <Select name="category" aria-label="Category" defaultValue="Web" className="flex-auto">
        <option value="">All</option>
        <option>Web</option>
      </Select>,
    );
    expect(attr(html, "div", "class")).toBe("relative flex-auto");
    expect(attr(html, "select", "class")).toMatch(/^field field-fixed field-filter .*\bappearance-none\b/);
    expect(attr(html, "select", "name")).toBe("category");
    expect(html).toContain('<option selected="">Web</option>');
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[^>]*pointer-events-none/);
  });
});
