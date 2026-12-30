import { useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireCreator: vi.fn(), pending: false }));
vi.mock("../src/lib/session", () => ({ requireCreator: mocks.requireCreator }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }), redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  useFormStatus: () => ({ pending: mocks.pending }),
  createPortal: (node: unknown) => node,
}));

import StripePage from "../src/app/dashboard/stripe/page";
import { keepInPlace } from "../src/app/dashboard/stripe/keep-in-place";
import { PaymentMethods, RemoveDialog, TurnOff, type StripeState } from "../src/app/dashboard/stripe/payment-methods";
import { ConfirmDialog } from "../src/components/ui/dialog";
import { StripeGuide } from "../src/app/dashboard/stripe/stripe-guide";
import { encrypt } from "../src/lib/crypto";
import { legalCopy } from "../src/lib/legal/copy";
import { USDC_PAUSED_REASON } from "../src/lib/usdc-status";

const WALLET = `0x${"ab".repeat(20)}`;
const KEY = ["rk", "live", "exampleexample9876"].join("_");
const text = (html: string) =>
  html.replace(/<wbr\/?>/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1");
/** One method's row, from its id to the next one. */
const row = (html: string, method: string) => html.split(/<li id="/).find((part) => part.startsWith(`${method}"`)) ?? "";
const toggle = (html: string, method: string) => html.match(new RegExp(`<button[^>]*id="${method}-toggle"[^>]*>`))?.[0] ?? "";

async function page(user: Record<string, unknown> = {}, params: Record<string, string> = {}) {
  mocks.requireCreator.mockResolvedValue({ username: "maker", stripeKeyEnc: null, stripeMode: null, paypalEmail: null, usdcAddress: null, ...user });
  return renderToStaticMarkup(await StripePage({ searchParams: Promise.resolve(params) }));
}
const list = (props: Partial<Parameters<typeof PaymentMethods>[0]> = {}) =>
  renderToStaticMarkup(<PaymentMethods paypalEmail={null} stripe={null} usdcAddress={null} stripeGuide={<StripeGuide />} {...props} />);

beforeEach(() => {
  mocks.pending = false;
  vi.stubEnv("APP_URL", "https://buymeatokens.test");
  vi.stubEnv("ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
});
afterEach(() => vi.unstubAllEnvs());

describe("the state of each method", () => {
  it("starts with everything off, closed, and one main button", async () => {
    const html = await page();
    expect(text(html)).toContain("Supporters can't pay you yet. Set up PayPal or Stripe to start.");
    expect(text(row(html, "paypal"))).toContain("Off");
    expect(text(row(html, "stripe"))).toContain("Off");
    expect(toggle(html, "paypal")).toContain("btn-dark");
    expect(toggle(html, "stripe")).toContain("btn-line");
    for (const method of ["paypal", "stripe"]) {
      expect(toggle(html, method)).toContain('aria-expanded="false"');
      expect(html).toMatch(new RegExp(`id="${method}-settings"[^>]*inert=""`));
    }
    expect(toggle(html, "usdc")).toBe("");
  });

  it("shows PayPal as on, with its email and a way to turn it off", async () => {
    const html = await page({ paypalEmail: "maker@example.com" });
    expect(text(html)).toContain("Supporters can pay you with PayPal.");
    expect(text(row(html, "paypal"))).toMatch(/PayPal On maker@example\.com Change/);
    expect(html).toContain("Stop accepting PayPal");
    expect(html).not.toContain("Disconnect Stripe");
  });

  it("shows a live key by its last four characters only", async () => {
    const html = await page({ paypalEmail: "maker@example.com", stripeKeyEnc: encrypt(KEY), stripeMode: "live" });
    expect(text(html)).toContain("Supporters can pay you with PayPal or Stripe.");
    expect(text(row(html, "stripe"))).toContain("On Key ending in 9876");
    expect(html).not.toContain(KEY.slice(0, 16));
    expect(html).toContain("Disconnect Stripe");
  });

  it("doesn't call a test key ready for supporters", async () => {
    const html = await page({ stripeKeyEnc: encrypt(KEY.replace("live", "test")), stripeMode: "test" });
    expect(text(html)).toContain("Stripe only takes test cards for now. Add a live key to get paid.");
    expect(text(row(html, "stripe"))).toContain("Test mode Test cards only. Key ending in 9876 Go live");
    expect(toggle(html, "stripe")).toContain("btn-dark");
  });

  it("asks for a new key when the saved one can't be read", async () => {
    const html = await page({ stripeKeyEnc: "broken", stripeMode: "live" });
    expect(text(html)).toContain("Supporters can't pay you right now. Stripe needs a new key.");
    expect(text(row(html, "stripe"))).toContain("Needs a new key We can't read your saved key Fix");
  });

  it("keeps the reason USDC is inactive in view, with or without a saved wallet", async () => {
    for (const usdcAddress of [null, WALLET]) {
      const html = await page({ usdcAddress });
      const [header, settings = ""] = row(html, "usdc").split('id="usdc-settings"');
      expect(text(header)).toMatch(new RegExp(`Inactive (Details )?${USDC_PAUSED_REASON}`));
      expect(settings.includes("Remove saved address")).toBe(usdcAddress !== null);
      expect(html).not.toContain('name="address"');
    }
  });

  it("greets a creator whose page has just gone live", async () => {
    expect(text(await page({}, { welcome: "1" }))).toContain("Your page is live at /maker.");
    expect(text(await page())).not.toContain("Your page is live");
  });
});

describe("what has to be said", () => {
  it("always shows who takes what and who pays the taxes", async () => {
    const html = await page();
    expect(text(html)).toContain("We take 0% commission and never hold your money. Payment provider fees may apply.");
    expect(text(html)).toContain(legalCopy().creatorPaymentNotice);
    expect(html).toContain('href="/faq/taxes"');
  });

  it("puts the PayPal advice in PayPal's own settings", () => {
    const html = row(list({ initialOpen: "paypal" }), "paypal");
    expect(html).toMatch(/id="paypal-settings"[^>]*data-open=""/);
    expect(html).not.toContain('inert=""');
    expect(text(html)).toContain("PayPal account optional");
    expect(text(html)).toContain("PayPal isn't available in every country.");
  });

  it("says everything Stripe needs right above the key, and how the key is kept", () => {
    const html = row(list({ initialOpen: "stripe" }), "stripe");
    expect(html).not.toContain("<details");
    const words = text(html);
    for (const expected of [
      "click Create restricted key, not the secret one",
      "How will you be using this key? Providing this key to a third-party application",
      "Name buymeatokens",
      "Website, if asked buymeatokens.test",
      "All other permissions None",
      "Stripe shows a live key only once",
      "sandbox (test mode)",
      "encrypted (AES-256-GCM)",
      "last four characters",
      "revoke it in Stripe at any time",
      "Secret keys (sk_) are refused",
    ]) expect(words).toContain(expected);
    expect(words).toMatch(/Checkout Sessions Search for it in the permissions list Write/);
    expect(words).toMatch(/Charges and Refunds So payments you refund stop counting Read/);
    expect(html).toContain('aria-label="Copy name"');
    expect(html).toContain('aria-label="Copy website"');
    expect(html).toMatch(/<input(?=[^>]*name="key")(?=[^>]*type="password")(?=[^>]*autoComplete="off")(?=[^>]*aria-describedby)[^>]*>/i);
  });

  it("folds the instructions away only for a live key", () => {
    const html = (mode: NonNullable<StripeState>["mode"]) => list({ initialOpen: "stripe", stripe: { mode, last4: "9876" } });
    expect(html("live")).toContain("<details");
    expect(text(html("live"))).toContain("Checkout Sessions set to Write, Charges and Refunds set to Read, and everything else set to None");
    expect(html("test")).not.toContain("<details");
    expect(html("unreadable")).not.toContain("<details");
  });

  it("says when the key can't read refunds, with Stripe closed too", () => {
    const words = (refundsUnread: boolean) => text(list({ stripe: { mode: "live", last4: "9876", refundsUnread } }));
    expect(words(true)).toContain("set Charges and Refunds to Read. The key stays the same.");
    expect(words(false)).not.toContain("The key stays the same.");
  });
});

it("names the Stripe settings behind local payment methods, also where the instructions are folded", () => {
  for (const stripe of [null, { mode: "live", last4: "9876" }] as const) {
    const html = row(list({ initialOpen: "stripe", stripe }), "stripe").replace(/<details>[\s\S]*?<\/details>/g, "");
    expect(text(html)).toContain("supporters in India can pay with UPI, and in China with Alipay or WeChat Pay");
    expect(html).toContain('href="https://dashboard.stripe.com/settings/payment_methods"');
    expect(html).toContain('href="https://dashboard.stripe.com/settings/adaptive-pricing"');
  }
});

it("says what each form is doing while it works", () => {
  mocks.pending = true;
  const html = list({ paypalEmail: "maker@example.com", stripe: { mode: "live", last4: "9876" }, usdcAddress: WALLET });
  for (const label of ["Saving…", "Checking…", "Removing…", "Disconnecting…"]) expect(html).toContain(label);
});

it("shows one main button: a row's while all are closed, else the open form's", () => {
  const main = (html: string) => ["paypal", "stripe"].filter((method) => toggle(html, method).includes("btn-dark"));
  expect(main(list())).toEqual(["paypal"]);
  expect(main(list({ initialOpen: "stripe" }))).toEqual([]);
  const test = { mode: "test", last4: "9876" } as const;
  expect(main(list({ stripe: test }))).toEqual(["stripe"]);
  expect(main(list({ stripe: test, initialOpen: "paypal" }))).toEqual([]);
});

it("lets a long email break before its @ and nowhere else first", () => {
  expect(list({ paypalEmail: "alexandra.thompson@example.com" })).toContain("alexandra.thompson<wbr/>@example.com");
});

describe("removing what can't be typed in again", () => {
  const question = { title: "Disconnect Stripe?", body: "You'll need a new key.", yes: "Disconnect" };
  // The dialog goes into the page's body; createPortal above leaves it where it is.
  beforeEach(() => vi.stubGlobal("document", { body: null }));
  afterEach(() => vi.unstubAllGlobals());

  it("stops the first click on the key and the wallet to ask, and lets PayPal's through", () => {
    /** Presses the button while it's first rendered, and returns the page after that. */
    const press = (asks: boolean) => {
      const preventDefault = vi.fn();
      const Pressed = () => {
        const pressed = useRef(false);
        const node = TurnOff({ action: async () => {}, pendingText: "Removing…", question: asks ? question : undefined, children: "Remove" });
        if (!pressed.current) {
          pressed.current = true;
          const [form] = (node.props as { children: [{ props: { onSubmit: (event: unknown) => void } }] }).children;
          form.props.onSubmit({ preventDefault });
        }
        return node;
      };
      return { html: renderToStaticMarkup(<Pressed />), preventDefault };
    };
    const key = press(true);
    expect(key.preventDefault).toHaveBeenCalledOnce();
    expect(key.html).toContain("<dialog");
    const paypal = press(false);
    expect(paypal.preventDefault).not.toHaveBeenCalled();
    expect(paypal.html).not.toContain("<dialog");
  });

  it("asks in a dialog, with Cancel first", () => {
    const html = renderToStaticMarkup(<RemoveDialog question={question} onAnswer={() => {}} />);
    expect(html).toMatch(/^<dialog[^>]*aria-labelledby/);
    const buttons = html.match(/<button[^>]*>[^<]*/g) ?? [];
    expect(buttons.map((button) => button.split(">")[1])).toEqual(["Cancel", "Disconnect"]);
    expect(buttons[1]).toContain("btn-danger");
    for (const button of buttons) expect(button).toContain('type="button"');
  });

  it("only goes ahead on a yes", () => {
    const answers: boolean[] = [];
    type Node = { props: { onClick?: () => void; onClose?: () => void; children?: unknown } };
    const found: Node[] = [];
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object" || !("props" in node)) return;
      const el = node as Node;
      if (el.props.onClick || el.props.onClose) found.push(el);
      walk(el.props.children);
    };
    const Probe = () => {
      const asked = RemoveDialog({ question, onAnswer: (yes) => answers.push(yes) });
      expect(asked.type).toBe(ConfirmDialog);
      walk(ConfirmDialog(asked.props));
      return null;
    };
    renderToStaticMarkup(<Probe />);
    const [dialog, cancel, yes] = found;
    dialog.props.onClose!();
    cancel.props.onClick!();
    yes.props.onClick!();
    expect(answers).toEqual([false, false, true]);
  });
});

describe("keeping a tapped row in place", () => {
  function screen() {
    const frames: ((now: number) => void)[] = [];
    const listeners = new Map<string, () => void>();
    const row = { top: 420 };
    const scrollBy = vi.fn(({ top }: { top: number }) => void (row.top -= top));
    vi.stubGlobal("window", {
      scrollBy,
      addEventListener: (type: string, run: () => void) => listeners.set(type, run),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    vi.stubGlobal("performance", { now: () => 0 });
    vi.stubGlobal("requestAnimationFrame", (run: (now: number) => void) => frames.push(run));
    vi.stubGlobal("cancelAnimationFrame", () => void (frames.length = 0));
    keepInPlace({ getBoundingClientRect: () => ({ top: row.top }) } as HTMLElement);
    return { row, scrollBy, listeners, frame: (now: number) => frames.shift()?.(now), waiting: () => frames.length };
  }
  afterEach(() => vi.unstubAllGlobals());

  it("follows it while the row above folds, then lets go", () => {
    const { row, frame, waiting, listeners } = screen();
    for (const [now, moved] of [[16, 100], [200, 250], [450, 91]]) {
      row.top -= moved;
      frame(now);
      expect(row.top).toBe(420);
    }
    frame(700);
    expect(waiting()).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it("gives way to the reader's own scrolling", () => {
    const { row, scrollBy, frame, listeners } = screen();
    listeners.get("wheel")!();
    row.top -= 100;
    frame(16);
    expect(scrollBy).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
  });
});
