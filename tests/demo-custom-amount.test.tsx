import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// There is no DOM library here, so the card is rendered with its state already set: the custom amount, and the status.
const h = vi.hoisted(() => ({ custom: "", status: "idle", calls: 0 }));
vi.mock("react", async (importOriginal) => {
  const real = await importOriginal<typeof import("react")>();
  return {
    ...real,
    useState: (init: unknown) => {
      const state = (real.useState as (v: unknown) => unknown[])(init);
      const i = h.calls++;
      return i === 1 ? [h.custom, state[1]] : init === "idle" ? [h.status, state[1]] : state;
    },
  };
});

import { DemoSupportCard } from "../src/components/demo-support-card";
import { MAX_SUPPORT_UNITS } from "../src/lib/pricing";
import { visibleText } from "./visible-text";

function render(custom: string, status = "idle") {
  Object.assign(h, { custom, status, calls: 0 });
  const html = renderToStaticMarkup(<DemoSupportCard />);
  const pay = html.match(/<button[^>]*data-demo-pay[^>]*>.*?<\/button>/)![0];
  return { html, amount: html.match(/<input[^>]*aria-label="Custom amount[^>]*>/)![0], pay, words: visibleText(pay) };
}

describe("the homepage demo's custom amount", () => {
  it("is typed inside its tile, so picking it adds nothing that moves the card", () => {
    const fields = (html: string) => html.match(/<(input|label)\b/g);
    expect(render("7").html).toMatch(/<label class="support-card-tile support-card-tile-selected [^"]*min-h-12\.5[^>]*>(?:(?!<\/label>).)*<input/);
    expect(fields(render("7").html)).toEqual(fields(render("").html));
  });

  it.each(["1", "7", String(MAX_SUPPORT_UNITS)])("can be paid at %sM", (custom) => {
    const { amount, pay, words } = render(custom);
    expect(amount).toContain('aria-invalid="false"');
    expect(pay).not.toContain('disabled=""');
    expect(words).toBe(`Pay $${custom} with PayPal`);
  });

  it.each(["0", "1.5", "abc", String(MAX_SUPPORT_UNITS + 1)])("can't be paid at %s, like the real one", (custom) => {
    const { amount, pay, words } = render(custom);
    expect(render(custom).html).toMatch(/<label class="[^"]*border-danger-edge/);
    expect(amount).toContain('aria-invalid="true"');
    expect(pay).toContain('disabled=""');
    expect(words).toBe("Pay with PayPal");
  });
});

describe("the homepage demo's pay button", () => {
  it("has the look of the real one", () => {
    expect(render("").pay).toMatch(/class="btn-iris btn-xl w-full /);
  });

  it("keeps the same button size and one icon, at the system's size, while paying and confirming", () => {
    for (const [status, icon] of [["idle", "size-3"], ["processing", "size-4"], ["done", "size-4"]]) {
      const { pay } = render("", status);
      expect(pay).toContain("btn-xl");
      expect(pay.match(/<svg/g)).toHaveLength(1);
      expect(pay).toMatch(new RegExp(`<svg[^>]*class="[^"]*\\b${icon}\\b`));
      expect(pay).toContain(`aria-busy="${status === "processing"}"`);
    }
  });

  it("keeps the tick whole when the thank-you takes two lines", () => {
    const { pay, words } = render("", "done");
    expect(words).toBe("5M AI tokens funded for renanuya");
    expect(pay).toMatch(/<svg[^>]*class="[^"]*shrink-0/);
  });
});
