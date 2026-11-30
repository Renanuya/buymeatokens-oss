import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SupportForm } from "../src/app/[username]/support-form";
import { CreatorPageBody } from "../src/components/creator-page";
import { mobileReviewPage } from "../docs/reviews/mobile-interface/fixture";
import { EarningsCard } from "../src/app/dashboard/earnings-card";

const actions = vi.hoisted(() => ({ startCheckout: vi.fn(), startPaypal: vi.fn() }));
vi.mock("../src/app/[username]/actions", () => ({ ...actions, confirmUsdcPayment: vi.fn() }));

const form = (overrides = {}) => renderToStaticMarkup(<SupportForm
  username="mobile-review" displayName="Ada Morgan" avatarUrl={null} unitPriceCents={300}
  cardEnabled paypalEnabled usdcAddress={mobileReviewPage.payments.usdcAddress}
  disabledReason={null} preview {...overrides}
/>);

describe("mobile support form semantics", () => {
  it("connects the optional-details disclosure to its content without removing the fields", () => {
    const html = form();
    const controls = /aria-expanded="false" aria-controls="([^"]+)"/.exec(html)?.[1];
    expect(controls).toBeTruthy();
    expect(html).toContain(`id="${controls}"`);
    expect(html).toContain("Add your name or a message");
    expect(html).toContain('aria-label="Your name"');
    expect(html).toContain('aria-label="Message"');
  });

  it("keeps persistent labels connected to their fields, including multiple form instances", () => {
    const html = renderToStaticMarkup(<>{[1, 2].map((key) => <SupportForm key={key}
      username="mobile-review" displayName="Ada" avatarUrl={null} unitPriceCents={300}
      cardEnabled paypalEnabled={false} usdcAddress={null} disabledReason={null} preview
    />)}</>);
    const ids = [...html.matchAll(/<label for="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) expect(html).toContain(`id="${id}"`);
    expect(html).toContain('autoComplete="name"');
  });

  it("exposes payment choices as native toggle buttons rather than incomplete tabs", () => {
    const html = form();
    const choices = html.slice(html.indexOf('aria-label="Payment method"'));
    expect(choices).toContain('aria-pressed="true"');
    expect(choices.match(/aria-pressed="false"/g)).toHaveLength(2);
    expect(html).not.toContain('role="tab');
    expect(html).toContain("Support with $9");
    expect(actions.startCheckout).not.toHaveBeenCalled();
    expect(actions.startPaypal).not.toHaveBeenCalled();
  });

  it("omits a redundant method selector and preserves the disabled-payment state", () => {
    const html = form({ paypalEnabled: false, usdcAddress: null, disabledReason: "Payments are not connected yet." });
    expect(html).not.toContain('aria-label="Payment method"');
    expect(html).toContain('disabled=""');
    expect(html).toContain("Payments are not connected yet.");
  });
});

describe("mobile creator content", () => {
  it("keeps long creator/supporter content and reply attribution available in the rendered page", () => {
    const longName = "Alexandra".repeat(8);
    const page = { ...mobileReviewPage, name: longName, supporters: [{ ...mobileReviewPage.supporters[0], name: longName, message: "First line\nSecond line <script>unsafe</script>" }] };
    const html = renderToStaticMarkup(<CreatorPageBody page={page} preview />);
    expect(html).toContain(longName);
    expect(html).toContain("First line\nSecond line &lt;script&gt;unsafe&lt;/script&gt;");
    expect(html).toContain(`aria-label="Reply from ${longName} to ${longName}"`);
    expect(html).toContain("Early supporter");
    expect(html).toContain("Contributor");
    expect(html).toContain('aria-label="Token goal"');
  });
});

describe("dashboard range semantics", () => {
  it("exposes range choices as a labelled toggle group with one selected range", () => {
    const now = Date.UTC(2026, 10, 30);
    const buckets = (count: number) => Array.from({ length: count }, (_, i) => ({ start: now - (count - i) * 86400000, cents: 300, units: 1, count: 1 }));
    const html = renderToStaticMarkup(<EarningsCard history={{ days: buckets(60), months: buckets(24) }} lifetime={{ cents: 2400, units: 8, supporters: 8 }} now={now} />);
    expect(html).toContain('role="group" aria-label="Range"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(1);
    expect(html).toContain("12 months");
    expect(html).not.toContain('role="tab');
  });
});
