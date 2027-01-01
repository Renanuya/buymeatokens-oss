import { readFileSync } from "node:fs";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// No DOM here: a component is called as a function with its hooks backed by arrays, and `render` is called again after
// each event, the way React would.
const hooks = vi.hoisted(() => ({
  state: [] as unknown[],
  refs: [] as { current: unknown }[],
  effects: [] as (() => void)[],
  nextState: 0,
  nextRef: 0,
}));
// Called as functions here, components have no context to read the language from.
vi.mock("#language", async () => {
  const { ENGLISH } = await import("../src/lib/i18n/text");
  return { useT: () => ENGLISH };
});
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useId: () => "id",
  useState: (initial: unknown) => {
    const i = hooks.nextState++;
    if (i >= hooks.state.length) hooks.state.push(typeof initial === "function" ? initial() : initial);
    return [hooks.state[i], (v: unknown) => (hooks.state[i] = typeof v === "function" ? v(hooks.state[i]) : v)];
  },
  useRef: (initial: unknown) => (hooks.refs[hooks.nextRef++] ??= { current: initial }),
  useEffect: (run: () => void) => hooks.effects.push(run),
  useLayoutEffect: () => {},
}));
vi.mock("../src/app/draft-actions", () => ({ draftWithAiAction: vi.fn() }));
vi.mock("../src/app/dashboard/actions", () => ({ updateProfileAction: vi.fn() }));
vi.mock("../src/app/dashboard/settings/avatar-actions", () => ({ uploadAvatarAction: vi.fn() }));
vi.mock("../src/app/dashboard/settings/preview-actions", () => ({ previewRepoStatsAction: vi.fn() }));
vi.mock("../src/components/readme-quick-add", () => ({ ReadmeQuickAdd: () => null }));
vi.mock("../src/components/use-readme-check", () => ({ useReadmeCheck: () => [null, () => {}] }));

const { Field, InputGroup } = await import("../src/components/ui/field");
const { TextButton } = await import("../src/components/ui/text-link");
const { Message } = await import("../src/components/form-message");
const { GoalField } = await import("../src/components/profile-fields/goal-field");
const { SocialFields } = await import("../src/components/profile-fields/social-fields");
const { ThankYouField } = await import("../src/components/profile-fields/thank-you-field");
const { NameEditor } = await import("../src/app/dashboard/settings/page-editor");
const { SOCIAL_NETWORKS, normalizeSocial, socialsFromForm } = await import("../src/lib/socials");

type Props = Record<string, any>;
type Element = ReactElement<Props>;

/** Every element in the tree, with the site's own hook-free wrappers opened up. */
function walk(node: ReactNode, out: Element[] = []) {
  if (Array.isArray(node)) node.forEach((n) => walk(n, out));
  else if (node && typeof node === "object" && "props" in node) {
    const el = node as Element;
    out.push(el);
    if (el.type === Field || el.type === InputGroup) walk((el.type as (props: Props) => ReactNode)(el.props), out);
    else walk(el.props.children, out);
  }
  return out;
}
const text = (node: ReactNode): string =>
  Array.isArray(node) ? node.map(text).join("") : node && typeof node === "object" && "props" in node ? text((node as Element).props.children) : typeof node === "string" || typeof node === "number" ? String(node) : "";
const message = (all: Element[]) => {
  const found = all.find((e) => e.type === Message);
  return found ? text(found.props.children) : null;
};

/** Renders `component` again on every call. */
const renderer = (component: () => ReactNode) => () => {
  hooks.nextState = hooks.nextRef = 0;
  hooks.effects = [];
  return walk(component());
};

beforeEach(() => {
  hooks.state = [];
  hooks.refs = [];
});

describe("the token goal while Other is being typed in", () => {
  function goal() {
    const onValueChange = vi.fn();
    const onRemove = vi.fn();
    const render = renderer(() => GoalField({ defaultValue: 250, defaultPeriod: "monthly", onValueChange, onRemove }));
    const other = () => render().find((e) => e.props["aria-label"] === "Custom goal in millions of tokens")!;
    const type = (value: string) => other().props.onChange({ target: { value } });
    /** What the browser is told is wrong with the field, which is what holds back Done and Save. */
    const validity = () => {
      const field = { setCustomValidity: vi.fn() };
      other().props.ref.current = field;
      hooks.effects[0]();
      return field.setCustomValidity.mock.lastCall![0] as string;
    };
    const button = (label: string) => render().find((e) => (e.type === "button" || e.type === TextButton) && text(e) === label);
    return { onValueChange, onRemove, render, other, type, validity, button };
  }

  it("keeps the last amount and the fields when the box is emptied, and asks for an amount only on Done", () => {
    const { onValueChange, render, other, type, validity, button } = goal();
    expect(validity()).toBe("");
    type("");
    expect(onValueChange).toHaveBeenLastCalledWith(250);
    expect(button("Monthly")).toBeTruthy();
    expect(button("Remove goal")).toBeTruthy();
    expect(message(render())).toBeNull();

    expect(validity()).toBe("Type an amount, or remove the goal.");
    const preventDefault = vi.fn();
    other().props.onInvalid({ preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(message(render())).toBe("Type an amount, or remove the goal.");
    expect(other().props["aria-invalid"]).toBe(true);

    type("7");
    expect(onValueChange).toHaveBeenLastCalledWith(7);
    expect(message(render())).toBeNull();
    expect(validity()).toBe("");
  });

  it("keeps the last amount for one that can't be a goal, and says why at once", () => {
    const { onValueChange, render, type, validity } = goal();
    type("0");
    expect(onValueChange).toHaveBeenLastCalledWith(250);
    expect(message(render())).toContain("whole number");
    expect(validity()).toContain("whole number");
  });

  it("is removed by Remove goal alone", () => {
    const { onValueChange, onRemove, render, type, validity, button } = goal();
    type("");
    expect(onRemove).not.toHaveBeenCalled();
    button("Remove goal")!.props.onClick();
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(onRemove).toHaveBeenCalledOnce();
    expect(validity()).toBe("");
    expect(render().find((e) => e.props.name === "goal")!.props.value).toBe("");
  });

  it("shows the focus on the whole Other tile, and gives the reset options the amounts' look in both themes", () => {
    const all = goal().render();
    const tile = all.find((e) => e.type === "label")!;
    expect(tile.props.className).toContain("has-[input:focus]:border-focus has-[input:focus]:ring-4");
    const resets = all.filter((e) => e.type === "button" && ["Monthly", "Never"].includes(text(e)));
    expect(resets.map((e) => [text(e), /\bsupport-card-tile\b/.test(e.props.className), e.props.className.includes("support-card-tile-selected")]).sort()).toEqual([
      ["Monthly", true, true],
      ["Never", true, false],
    ]);
  });
});

describe("a wrong link when the part is put away", () => {
  it("shows its message under its own field, without leaving the field first", () => {
    const render = renderer(() => SocialFields({ defaultValue: {} }));
    const field = (name: string) => render().find((e) => e.type === "input" && e.props.name === name)!;
    const validity = (name: string) => {
      const input = { setCustomValidity: vi.fn() };
      field(name).props.ref(input);
      return input.setCustomValidity.mock.lastCall![0] as string;
    };
    field("social_x").props.onChange({ target: { value: "not a handle" } });
    expect(message(render())).toBeNull();
    expect(validity("social_x")).toContain("X handles are up to 15");
    expect(validity("social_github")).toBe("");

    field("social_x").props.onInvalid({ preventDefault: () => {} });
    expect(message(render())).toBe("X handles are up to 15 letters, numbers or underscores.");
    expect(field("social_x").props["aria-invalid"]).toBe(true);
    expect(field("social_github").props["aria-invalid"]).toBeUndefined();
  });

  it("names its network once in each message", () => {
    for (const { key, label } of SOCIAL_NETWORKS) {
      const result = normalizeSocial(key, "not a link !");
      const error = "error" in result ? result.error : "";
      expect(error.toLowerCase().match(new RegExp(`\\b${label.toLowerCase()}\\b`, "g")), key).not.toBeNull();
      const data = new FormData();
      data.set(`social_${key}`, "not a link !");
      expect(socialsFromForm(data)).toEqual({ error });
    }
  });
});

describe("the thank-you note's count", () => {
  it.each([
    [279, "neither"],
    [280, "full"],
    [281, "over"],
  ])("at %i of 280 is %s", (length, look) => {
    const render = renderer(() => ThankYouField({ defaultValue: "x".repeat(length), name: "Lena", firstName: "Lena", avatarUrl: null }));
    const counter = render().find((e) => e.props.max === 280)!;
    const html = (counter.type as (props: Props) => Element)(counter.props).props.className as string;
    expect(html.includes("text-danger-text")).toBe(look === "over");
    expect(html.includes("text-accent-text")).toBe(look === "full");
  });
});

describe("the name, edited where it is", () => {
  function name() {
    const onDraft = vi.fn();
    const render = renderer(() => NameEditor({ saved: "Lena Fischer", current: "Lena Fischer", content: "Lena Fischer.", onDraft }));
    return { onDraft, render };
  }

  it("shows its Edit label and a full focus line to the keyboard, with classes Tailwind can find in the source", () => {
    const button = name()
      .render()
      .find((e) => e.props.id === "edit-name")!;
    expect(button.props.className.split(" ")).toEqual(expect.arrayContaining(["focus-visible:outline-2", "focus-visible:outline-focus"]));
    const label = walk(button.props.children).find((e) => /group-hover\/part/.test(e.props.className ?? ""))!;
    const shows = label.props.className.split(" ").filter((c: string) => c.includes("group-focus-visible/part"));
    expect(shows).toHaveLength(1);
    expect(readFileSync(new URL("../src/app/dashboard/settings/page-editor.tsx", import.meta.url), "utf8")).toContain(shows[0]);
  });

  it("opens as a field that wraps like the name, in the same box, and keeps pasted lines on one", () => {
    const { onDraft, render } = name();
    const resting = render()[0].props.className;
    render()
      .find((e) => e.props.id === "edit-name")!
      .props.onClick();
    const open = render();
    expect(open[0].props.className).toBe(resting);
    const field = open.find((e) => e.props["aria-label"] === "Display name")!;
    expect(field.type).toBe("textarea");
    field.props.onChange({ target: { value: "Lena \r\nMarie\nFischer" } });
    expect(onDraft).toHaveBeenLastCalledWith({ name: "Lena Marie Fischer" });
  });
});
