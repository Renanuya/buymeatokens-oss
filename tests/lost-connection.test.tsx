import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A click whose request never gets an answer. No DOM here: state is backed by an array, the component is called as a
// function, and its buttons are pressed through their handlers.
const slots = vi.hoisted(() => ({ values: [] as unknown[], next: 0, work: [] as Promise<void>[] }));
// Called as functions here, components have no context to read the language from.
vi.mock("#language", async () => {
  const { ENGLISH } = await import("../src/lib/i18n/text");
  return { useT: () => ENGLISH };
});
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useId: () => "id",
  useEffect: () => {},
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => {
    const i = slots.next++;
    if (i >= slots.values.length) slots.values.push(initial);
    return [slots.values[i], (v: unknown) => (slots.values[i] = v)];
  },
  useTransition: () => [false, (job: () => Promise<void>) => slots.work.push(job())],
}));

const actions = vi.hoisted(() => ({ like: vi.fn(), reply: vi.fn(), enable: vi.fn(), disable: vi.fn() }));
vi.mock("../src/app/dashboard/support-actions", () => ({ likeSupportAction: actions.like, replyToSupportAction: actions.reply }));
vi.mock("../src/app/dashboard/actions", () => ({ enableAlertsAction: actions.enable, disableAlertsAction: actions.disable }));

const { SupportThread } = await import("../src/components/support-thread");
const { Button } = await import("../src/components/ui/button");
const { Textarea } = await import("../src/components/ui/field");
const { StreamAlerts, AlertsQuestion } = await import("../src/app/dashboard/account/stream-alerts");

type Props = Record<string, any>;

/** Every element of the returned tree, without rendering child components. */
function walk(node: ReactNode, out: ReactElement<Props>[] = []) {
  if (Array.isArray(node)) node.forEach((n) => walk(n, out));
  else if (node && typeof node === "object" && "props" in node) {
    const el = node as ReactElement<Props>;
    out.push(el);
    walk(el.props.children, out);
  }
  return out;
}

const draw = (component: () => ReactNode) => {
  slots.next = 0;
  const all = walk(component());
  return {
    all,
    button: (text: string) => all.find((e) => (e.type === "button" || e.type === Button) && [e.props.children].flat().includes(text))!.props,
    error: all.find((e) => e.props.role === "alert")?.props.children,
  };
};
const settle = () => Promise.all(slots.work);
const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/login;307;" });

beforeEach(() => {
  slots.values = [];
  slots.work = [];
  vi.resetAllMocks();
});

describe("a like or a reply without a connection", () => {
  const thread = () =>
    draw(() =>
      SupportThread({
        donationId: "d1",
        supporterName: "Ines",
        reply: null,
        repliedAt: null,
        liked: false,
        creator: { name: "Lena", avatarUrl: null },
        owner: true,
      }),
    );

  it("takes the like back and says so", async () => {
    actions.like.mockRejectedValue(new TypeError("Failed to fetch"));
    thread().button("Like").onClick();
    expect(thread().button("Liked")).toBeDefined();
    await settle();
    expect(thread().error).toBe("Not saved. Try again.");
    expect(thread().button("Like")).toBeDefined();
  });

  it("keeps the half-written reply open", async () => {
    actions.reply.mockRejectedValue(new TypeError("Failed to fetch"));
    thread().button("Reply").onClick();
    const field = () => thread().all.find((e) => e.type === Textarea);
    field()!.props.onChange({ target: { value: "Thank you" } });
    thread().all.find((e) => e.type === "form")!.props.onSubmit({ preventDefault() {} });
    await settle();
    expect(thread().error).toBe("Not saved. Try again.");
    expect(field()!.props.value).toBe("Thank you");
  });

  it("lets a redirect through, such as to the login page", async () => {
    actions.like.mockRejectedValue(redirect);
    thread().button("Like").onClick();
    await expect(settle()).rejects.toBe(redirect);
  });
});

describe("Stream alerts", () => {
  const card = (enabled: boolean) => draw(() => StreamAlerts({ enabled }));
  const question = () => card(true).all.find((e) => e.type === AlertsQuestion)?.props;

  it("says when it couldn't be turned on, and clears that on the next try", async () => {
    actions.enable.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ url: "https://example.dev/alerts/x" });
    card(false).button("Turn on").onClick();
    await settle();
    expect(card(false).error).toBe("Not saved. Try again.");
    card(false).button("Turn on").onClick();
    await settle();
    expect(card(false).error).toBeUndefined();
  });

  it("asks before the URL stops working, and does nothing on Cancel", async () => {
    actions.enable.mockResolvedValue({ url: "https://example.dev/alerts/x" });
    for (const [label, kind, action] of [["Regenerate", "regenerate", actions.enable], ["Disable", "disable", actions.disable]] as const) {
      card(true).button(label).onClick();
      expect(question()!.kind).toBe(kind);
      question()!.onAnswer(false);
      expect(question()).toBeUndefined();
      expect(action).not.toHaveBeenCalled();
      card(true).button(label).onClick();
      question()!.onAnswer(true);
      await settle();
      expect(action).toHaveBeenCalledTimes(1);
    }
  });

  it("previews the alert as viewers see it, without the options that are off", () => {
    expect(card(true).all.find((e) => e.type === Button && e.props.href)!.props.href).toBe("/alerts/preview?test=1");
  });
});
