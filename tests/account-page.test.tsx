import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EndpointView } from "../src/lib/webhooks";
import { visibleText } from "./visible-text";

const mocks = vi.hoisted(() => ({
  user: {} as Record<string, unknown>,
  endpoints: [] as unknown[],
  hint: null as string | null,
  accepted: true,
  /** What each server action answered last. */
  answers: new Map<unknown, unknown>(),
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: (action: unknown, initial: unknown) => [mocks.answers.get(action) ?? initial, () => {}, false],
}));
vi.mock("../src/lib/session", () => ({ requireCreator: async () => mocks.user }));
vi.mock("../src/lib/consent", () => ({ hasCurrentConsent: () => mocks.accepted }));
vi.mock("../src/lib/discord", () => ({ storedDiscordHint: () => mocks.hint }));
vi.mock("../src/lib/payment-history", () => ({
  paymentHistory: async () => ({ confirmed: [], more: false, unresolved: [], unresolvedTotal: 0, pending: 0 }),
}));
vi.mock("../src/lib/webhooks", () => ({ MAX_ENDPOINTS: 3, listEndpoints: async () => mocks.endpoints }));
// A dialog is a portal into the page, which doesn't exist here: draw it in place.
vi.stubGlobal("document", { body: null });
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (node: unknown) => node,
}));
vi.mock("../src/app/dashboard/badge-actions", () => ({ trackBadgeCopy: vi.fn() }));
vi.mock("../src/app/dashboard/actions", () => ({ disableAlertsAction: vi.fn(), enableAlertsAction: vi.fn() }));
vi.mock("../src/app/dashboard/account/actions", () => ({
  connectDiscordAction: vi.fn(),
  deleteAccountAction: vi.fn(),
  disconnectDiscordAction: vi.fn(),
  setLeaderboardAction: vi.fn(),
  setSupportEmailsAction: vi.fn(),
  testDiscordAction: vi.fn(),
}));
vi.mock("../src/app/dashboard/account/webhook-actions", () => ({
  addWebhookAction: vi.fn(),
  deleteWebhookAction: vi.fn(),
  rotateWebhookAction: vi.fn(),
  testWebhookAction: vi.fn(),
}));

const actions = await import("../src/app/dashboard/account/actions");
const { addWebhookAction } = await import("../src/app/dashboard/account/webhook-actions");
const { DeleteAccountForm, DeleteAccountRow } = await import("../src/app/dashboard/account/delete-account");
const { EndpointQuestion } = await import("../src/app/dashboard/account/webhook-endpoints");
const { default: AccountPage } = await import("../src/app/dashboard/account/page");

const hook = (id: string, over: Partial<EndpointView> = {}): EndpointView => ({
  id,
  maskedUrl: `https://${id}.example.com/…`,
  status: "active",
  failStreak: 0,
  createdAt: 1,
  ...over,
});

const page = async () => renderToStaticMarkup(await AccountPage());
/** The markup of one row: from its id to the next row's or group's. */
const row = (html: string, id: string) => {
  const rest = html.slice(html.indexOf(`<div id="${id}"`));
  const end = rest.slice(5).search(/<div (id="[a-z-]+" )?class="scroll-mt-24"|<section/);
  return end < 0 ? rest : rest.slice(0, end + 5);
};

beforeEach(() => {
  mocks.user = {
    id: "a",
    login: "Lena",
    username: "lena",
    email: "lena@example.com",
    supportEmails: true,
    leaderboardOptIn: true,
    discordWebhookEnc: null,
    discordFailedAt: null,
    termsAcceptedAt: Date.UTC(2026, 6, 3, 12),
    ageConfirmedAt: 1,
    termsVersion: "2026-07",
  };
  mocks.endpoints = [];
  mocks.hint = null;
  mocks.accepted = true;
  mocks.answers.clear();
});

describe("account page", () => {
  it("keeps every linked id, and everything that opens starts closed", async () => {
    const html = await page();
    for (const id of ["emails", "discord", "stream-alerts", "leaderboard", "webhooks", "delete-account"]) expect(html, id).toContain(`<div id="${id}"`);
    // lib/webhooks.ts sends people to "the Discord section above".
    expect(html.indexOf('id="discord"')).toBeLessThan(html.indexOf('id="webhooks"'));
    expect(html).not.toContain('aria-expanded="true"');
    const panels = html.match(/<div id="[^"]+" role="region"[^>]*>/g)!;
    expect(panels).toHaveLength(5);
    for (const panel of panels) {
      expect(panel).toContain("inert");
      expect(html).toContain(`aria-controls="${/id="([^"]+)"/.exec(panel)![1]}"`);
    }
  });

  it("says where emails go, or why there is no address yet", async () => {
    expect(visibleText(row(await page(), "emails"))).toContain("Sent to lena@example.com.");
    mocks.user.email = null;
    expect(visibleText(row(await page(), "emails"))).toContain("We don't have your email yet.");
  });

  it("says beside the leaderboard switch what is public and that it can be turned off", async () => {
    const line = visibleText(row(await page(), "leaderboard"));
    expect(line).toContain("Shows everyone your name, avatar, supporter count and how much you received. On by default; turn it off any time.");
    expect(line).toContain("last day, week, month and all time");
  });

  it("offers the CSV and says what it covers", async () => {
    const html = await page();
    expect(html).toMatch(/<a [^>]*href="\/api\/creators\/lena\/payments\.csv"[^>]*>Download<\/a>/);
    expect(visibleText(html)).toContain("before fees");
    expect(visibleText(html)).toContain("payments made outside buymeatokens are not included");
  });

  it("shows the accepted version, date and age, or that the Terms are still open", async () => {
    const accepted = await page();
    expect(visibleText(accepted)).toMatch(/Version 2026-07, accepted [^.]*2026\. You confirmed you're 18 or older\./);
    for (const href of ["/terms", "/privacy", "/faq/taxes"]) expect(accepted).toContain(`href="${href}"`);
    mocks.accepted = false;
    expect(visibleText(await page())).toContain("You haven't accepted the current version. Your page stays online");
  });
});

describe("Discord row", () => {
  it("asks for a webhook and says how it is kept when none is connected", async () => {
    const html = row(await page(), "discord");
    expect(html).toContain('aria-label="Connect: Discord"');
    expect(html).toMatch(/<input[^>]*name="webhook"[^>]*type="password"|<input[^>]*type="password"[^>]*name="webhook"/);
    expect(visibleText(html)).toContain("We store it encrypted and never show it again.");
    expect(visibleText(html)).not.toContain("Disconnect");
  });

  it("shows the connection, its last four characters, and the test and disconnect buttons", async () => {
    mocks.hint = "a1b2";
    const html = visibleText(row(await page(), "discord"));
    expect(html).toContain("Discord Connected");
    expect(html).toContain("Webhook ending in a1b2");
    expect(html).toContain("Send test message");
    expect(html).toContain("Disconnect");
    expect(html).toContain("Replace");
  });

  it("says on the closed row that Discord dropped the webhook", async () => {
    mocks.user.discordFailedAt = 1;
    const html = row(await page(), "discord");
    const alert = html.indexOf('role="alert"');
    expect(alert).toBeGreaterThan(0);
    expect(alert).toBeLessThan(html.indexOf('role="region"'));
    expect(visibleText(html)).toContain("Your webhook stopped working.");
  });

  it("shows answers, and no longer says Connected after disconnecting", async () => {
    mocks.answers.set(actions.connectDiscordAction, { error: "That isn't a Discord webhook URL." });
    expect(await page()).toContain("That isn&#x27;t a Discord webhook URL.");
    mocks.answers.set(actions.connectDiscordAction, { message: "Connected. New support will show up in your channel." });
    expect(await page()).not.toContain("New support will show up");
    mocks.hint = "a1b2";
    mocks.answers.set(actions.testDiscordAction, { message: "Test message sent. Check your channel." });
    const html = await page();
    expect(html).toContain("New support will show up");
    expect(html).toContain("Test message sent.");
  });
});

describe("Stream alerts row", () => {
  it("offers to turn them on, and says when they are on", async () => {
    const off = row(await page(), "stream-alerts");
    expect(off).toContain('aria-label="Set up: Stream alerts"');
    expect(visibleText(off)).toContain("Turn on");
    mocks.user.alertsEnabled = true;
    const on = row(await page(), "stream-alerts");
    expect(on).toContain('aria-label="Change: Stream alerts"');
    expect(visibleText(on)).toContain("Stream alerts On");
    expect(visibleText(on)).toContain("Regenerate");
  });
});

describe("webhooks row", () => {
  it("says what an event holds and never holds, and the limit, before the first endpoint", async () => {
    const html = row(await page(), "webhooks");
    expect(html).toContain('aria-label="Set up: Webhooks"');
    expect(html).toContain('name="url"');
    expect(visibleText(html)).toContain("name (if given), message, amount and method. Never an email or a transaction id.");
    expect(visibleText(html)).toContain("HTTPS only, up to 3 endpoints.");
  });

  it("counts working endpoints and points out one that fails", async () => {
    mocks.endpoints = [hook("one")];
    expect(visibleText(row(await page(), "webhooks"))).toContain("Webhooks 1 of 3");
    mocks.endpoints = [hook("one"), hook("two", { status: "failing", failStreak: 4 })];
    const html = visibleText(row(await page(), "webhooks"));
    expect(html).toContain("Needs attention");
    expect(html).toContain("Failing (4)");
  });

  it("tells two endpoints on one host apart by when they were added", async () => {
    const same = { maskedUrl: "https://example.com/…" };
    mocks.endpoints = [hook("a", { ...same, createdAt: Date.UTC(2026, 11, 3, 14, 5) }), hook("b", { ...same, createdAt: Date.UTC(2026, 11, 3, 14, 9) })];
    const html = row(await page(), "webhooks");
    expect(visibleText(html)).toContain("added Dec 3, 14:05 UTC");
    expect(html).toMatch(/<button[^>]*aria-label="Delete https:\/\/example.com\/…"[^>]*aria-describedby="b-added"/);
    expect(html).toMatch(/id="b-added">[^<]*added [^<]*14:09 UTC/);
  });

  it("says why an endpoint is off and how to turn it back on, only when it is", async () => {
    const why = "Turned off after too many failed attempts. It misses new events until you send a test that works.";
    mocks.endpoints = [hook("one", { status: "failing", failStreak: 4 })];
    expect(visibleText(row(await page(), "webhooks"))).not.toContain(why);
    mocks.endpoints = [hook("one", { status: "disabled", failStreak: 20 })];
    expect(visibleText(row(await page(), "webhooks"))).toContain(why);
  });

  it("still shows the new secret when the third endpoint takes the form away", async () => {
    mocks.endpoints = [hook("one"), hook("two"), hook("three", { status: "disabled" })];
    mocks.answers.set(addWebhookAction, { message: "Endpoint added.", secret: "whsec_test" });
    const html = row(await page(), "webhooks");
    expect(html).not.toContain('name="url"');
    expect(visibleText(html)).toContain("3 HTTPS endpoints is the most you can have.");
    expect(html).toContain("whsec_test");
    expect(html).toContain('aria-label="Copy secret"');
  });
});

describe("webhook questions", () => {
  it("says what a new secret and a deletion do, for which endpoint, with Cancel first", () => {
    const ask = (kind: "rotate" | "delete") => renderToStaticMarkup(<EndpointQuestion question={{ kind, endpoint: hook("one") }} onAnswer={() => {}} />);
    expect(visibleText(ask("rotate"))).toContain("The old one keeps working for 24 hours.");
    const gone = ask("delete");
    expect(visibleText(gone)).toContain("https://one.example.com/…");
    expect(visibleText(gone)).toContain("Added Jan 1, 00:00 UTC");
    expect(visibleText(gone)).toContain("Events waiting for it are dropped.");
    expect(gone.indexOf("Cancel")).toBeLessThan(gone.indexOf("Delete endpoint"));
  });
});

describe("deleting the account", () => {
  it("tells everything in the dialog: what goes, what stays, the download and the email address", async () => {
    const tree = await AccountPage();
    const find = (node: unknown): { props: { children: React.ReactNode; confirmName: string } } | undefined => {
      if (Array.isArray(node)) return node.map(find).find(Boolean);
      const el = node as { type?: unknown; props?: { children?: unknown } } | null;
      if (!el || typeof el !== "object") return undefined;
      return el.type === DeleteAccountRow ? (el as never) : find(el.props?.children);
    };
    const { props } = find(tree)!;
    expect(props.confirmName).toBe("Lena");
    const html = renderToStaticMarkup(<>{props.children}</>);
    const said = visibleText(html);
    for (const fact of [
      "PayPal email, wallet address and the saved Stripe key",
      "support records",
      "goes offline right away",
      "can't be undone",
      "Download it first",
      "stays in your own PayPal, Stripe or wallet",
      "USDC transfers on Base are public",
      "never stored your GitHub access token",
      "privacy@buymeatokens.com",
    ]) expect(said, fact).toContain(fact);
    expect(html).toContain("/payments.csv");
    expect(html).toContain("https://github.com/settings/applications");
  });

  it("keeps the button off until the name is typed, and shows the server's answer", () => {
    mocks.answers.set(actions.deleteAccountAction, { error: "Type Lena to confirm. Nothing was deleted." });
    const html = renderToStaticMarkup(<DeleteAccountForm confirmName="Lena" onCancel={() => {}} />);
    expect(html).toMatch(/<button type="submit" disabled=""[^>]*>Delete my account/);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Nothing was deleted.");
  });
});
