import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/[username]/actions", () => ({ confirmUsdcPayment: vi.fn(), startCheckout: vi.fn(), startPaypal: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { SupportForm } from "../src/app/[username]/support-form";
import { DemoSupportCard } from "../src/components/demo-support-card";
import { MAX_SUPPORT_UNITS, SUPPORTER_NAME_MAX, SUPPORT_MESSAGE_MAX } from "../src/lib/pricing";
import { METHOD_CHOICE, METHOD_SELECTED, bundleTile } from "../src/components/support-controls";

const live = renderToStaticMarkup(
  <SupportForm username="demo" displayName="Demo" avatarUrl={null} cardEnabled paypalEnabled usdcAddress={null} disabledReason={null} />,
);
const demo = renderToStaticMarkup(<DemoSupportCard />);
const count = (html: string, part: string) => html.split(part).length - 1;

describe("support payment controls", () => {
  it("keeps keyboard focus separate from persistent selection", () => {
    for (const size of ["preview", "compact", "regular"] as const) {
      expect(bundleTile(size, true)).toContain("choice-selected");
      expect(bundleTile(size, false)).not.toContain("choice-selected");
      for (const picked of [true, false]) {
        expect(bundleTile(size, picked)).toContain("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus");
      }
    }
  });

  it("gives the two tile variants the same shape and only a different height", () => {
    for (const active of [true, false]) {
      expect(bundleTile("compact", active).replace("min-h-12.5", "min-h-15")).toBe(bundleTile("regular", active));
    }
    expect(bundleTile("compact", false)).toContain("rounded-xl");
  });

  it.each([
    ["live form", live, "regular"],
    ["homepage demo", demo, "compact"],
  ] as const)("uses the %s's variant on all four amount choices", (_, html, size) => {
    expect(count(html, bundleTile(size, true))).toBe(1);
    expect(count(html, bundleTile(size, false))).toBe(3);
  });

  it.each([
    // The amount comes first: one digit more than the largest has, so a number too big still gets its error
    // and never runs out of its tile.
    ["live form", live, [String(MAX_SUPPORT_UNITS).length + 1]],
    ["homepage demo", demo, [String(MAX_SUPPORT_UNITS).length + 1]],
  ])("limits the amount, name and message on the %s to what the server keeps", (_, html, amount) => {
    expect([...html.matchAll(/maxLength="(\d+)"/gi)].map((m) => Number(m[1]))).toEqual([...amount, SUPPORTER_NAME_MAX, SUPPORT_MESSAGE_MAX]);
  });

  // What each of them accepts: demo-custom-amount.test.tsx and custom-amount.test.ts.
  it.each([
    ["live form", live],
    ["homepage demo", demo],
  ])("takes the custom amount inside the last tile on the %s", (_, html) => {
    expect(MAX_SUPPORT_UNITS).toBe(500);
    expect(html).toMatch(/<label class="support-card-tile [^>]*>(?:(?!<\/label>).)*<input[^>]*aria-label="Custom amount in millions of AI tokens"/);
  });

  it.each([
    ["live form", live],
    ["homepage demo", demo],
  ])("gives both method choices on the %s a 44px minimum", (_, html) => {
    expect(METHOD_CHOICE).toContain("min-h-11");
    expect(count(html, METHOD_CHOICE)).toBe(2);
    expect(count(html, METHOD_SELECTED)).toBe(1);
  });
});
