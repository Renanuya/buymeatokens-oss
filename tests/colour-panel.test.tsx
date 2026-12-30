import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ColorInput } from "../src/components/ui/color-input";
import { Slider } from "../src/components/ui/slider";
import { SwatchPicker } from "../src/components/ui/swatch-picker";
import { hexToHsl, hslToHex } from "../src/lib/hsl";

// The colour panel in Look, and the page under it staying where it is while someone picks.

describe("the sliders' colours", () => {
  it("come back as the same hex", () => {
    const steps = [0, 1, 51, 127, 128, 200, 254, 255].map((n) => n.toString(16).padStart(2, "0"));
    for (const r of steps) for (const g of steps) for (const b of steps) expect(hslToHex(hexToHsl(`#${r}${g}${b}`))).toBe(`#${r}${g}${b}`);
  });

  it("reach the ends", () => {
    expect(hslToHex({ h: 0, s: 100, l: 50 })).toBe("#ff0000");
    expect(hslToHex({ h: 360, s: 100, l: 50 })).toBe("#ff0000");
    expect(hslToHex({ h: 240, s: 100, l: 50 })).toBe("#0000ff");
    expect(hslToHex({ h: 90, s: 80, l: 0 })).toBe("#000000");
    expect(hslToHex({ h: 90, s: 80, l: 100 })).toBe("#ffffff");
  });
});

describe("ColorInput", () => {
  const html = renderToStaticMarkup(<ColorInput control={{ id: "look-accent" }} label="Accent colour" value={null} fallback="#5465ee" onChange={() => {}} />);

  it("opens the site's own panel, never the browser's colour window", () => {
    expect(html).not.toContain('type="color"');
    expect(html).toMatch(/<button[^>]*popoverTarget="look-accent-panel"[^>]*aria-label="Pick accent colour"/i);
    expect(html).toMatch(/<div[^>]*id="look-accent-panel"[^>]*popover="auto"[^>]*role="dialog"/i);
  });
});

describe("the parts in the panel", () => {
  it("can be reached with the keyboard when no ready colour is picked", () => {
    const options = [{ key: "a", label: "A" }, { key: "b", label: "B" }];
    const html = renderToStaticMarkup(<SwatchPicker label="Ready colours" value={null} options={options} colors={{ a: "#000000", b: "#ffffff" }} onChange={() => {}} />);
    expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
    expect(html).not.toContain('aria-checked="true"');
  });

  it("say what a slider's number means", () => {
    const html = renderToStaticMarkup(<Slider label="Hue" min={0} max={360} value={150} valueText="150°" onChange={() => {}} />);
    expect(html).toContain('aria-label="Hue"');
    expect(html).toContain('aria-valuetext="150°"');
  });
});

describe("picking a look", () => {
  it("leaves the page being edited where it is: the space around it doesn't depend on the look", () => {
    const editor = readFileSync("src/app/dashboard/settings/page-editor.tsx", "utf8");
    expect(editor).toMatch(/<CreatorLook look=\{look\} className="[^"{}]*">/);
  });

  it("shapes the frame a new photo is placed in like the photo on the page", () => {
    const cropper = readFileSync("src/app/dashboard/settings/photo-cropper.tsx", "utf8");
    expect(cropper).toContain("data-photo={shape}");
    expect(cropper).toContain("rounded-photo");
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/^\[data-photo="circle"\] \{ --radius-photo: 9999px; \}/m);
  });
});
