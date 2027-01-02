import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A click whose request never gets an answer. No DOM here: state is backed by an array, the component is called as a
// function, and its buttons are pressed through their handlers.
const slots = vi.hoisted(() => ({
  values: [] as unknown[], next: 0, work: [] as Promise<void>[], submit: undefined as ((data: FormData) => void) | undefined,
}));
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
  useActionState: (action: (previous: unknown, data: FormData) => Promise<unknown>, initial: unknown) => {
    const i = slots.next++;
    if (i >= slots.values.length) slots.values.push(initial);
    const submit = (data: FormData) => {
      slots.work.push(action(slots.values[i], data).then((value) => { slots.values[i] = value; }));
    };
    slots.submit = submit;
    return [slots.values[i], submit, false];
  },
}));

const actions = vi.hoisted(() => ({ like: vi.fn(), reply: vi.fn(), enable: vi.fn(), disable: vi.fn(), report: vi.fn() }));
vi.mock("../src/app/dashboard/support-actions", () => ({ likeSupportAction: actions.like, replyToSupportAction: actions.reply }));
vi.mock("../src/app/dashboard/actions", () => ({ enableAlertsAction: actions.enable, disableAlertsAction: actions.disable }));
vi.mock("../src/app/[username]/report-action", () => ({ reportPageAction: actions.report }));

const { ReportDialog } = await import("../src/app/[username]/report-page");
const { FormMessage } = await import("../src/components/form-message");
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
  slots.submit = undefined;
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

describe("reporting a creator page without a connection", () => {
  const dialog = () => draw(() => ReportDialog({ username: "maker", name: "Maker", onClose: () => {} }));
  const message = () => dialog().all.find((e) => e.type === FormMessage)?.props.state;
  const report = () => {
    const data = new FormData();
    data.set("username", "maker");
    data.set("reason", "other");
    data.set("details", "This page needs a review.");
    data.set("email", "reader@example.test");
    return data;
  };
  const submit = (data: FormData) => {
    dialog();
    slots.submit!(data);
  };

  it("keeps the form open after a lost request and allows a retry", async () => {
    const error = "We couldn't send your report. Please try again in a moment.";
    actions.report.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ message: "sent" });
    const data = report();
    submit(data);
    await settle();
    expect(message()).toEqual({ error });
    const form = dialog().all.find((e) => e.type === "form");
    expect(form?.props.onSubmit).toBeTypeOf("function");
    expect(form?.props.action).toBeUndefined(); // React must not reset the inputs after a failed action.
    expect(actions.report).toHaveBeenNthCalledWith(1, {}, data);
    submit(data);
    await settle();
    expect(actions.report).toHaveBeenNthCalledWith(2, { error }, data);
    expect(dialog().all.find((e) => e.type === "form")).toBeUndefined();
    expect(dialog().all.some((e) => e.props.children === "Thanks, we got your report.")).toBe(true);
  });

  it("keeps server validation messages", async () => {
    actions.report.mockResolvedValueOnce({ error: "Check your email address, or leave it empty." });
    submit(report());
    await settle();
    expect(message()).toEqual({ error: "Check your email address, or leave it empty." });
  });

  it("lets a Next.js redirect through", async () => {
    actions.report.mockRejectedValueOnce(redirect);
    submit(report());
    await expect(settle()).rejects.toBe(redirect);
  });
});
