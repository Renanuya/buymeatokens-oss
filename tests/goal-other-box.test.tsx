import { Children, isValidElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

// No DOM environment is set up in this repo, so the goal field is called directly. The hooks keep their values
// between calls (as they would between renders), which is enough to clear the Other box and look again.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], next: 0 }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  const slot = (initial: unknown) => {
    const i = hooks.next++;
    if (!(i in hooks.slots)) hooks.slots[i] = initial;
    return i;
  };
  return {
    ...actual,
    useState: (initial: unknown) => {
      const i = slot(initial);
      return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = value; }];
    },
    useRef: (initial: unknown) => hooks.slots[slot({ current: initial })],
    useId: () => "goal-error",
    useEffect: () => undefined,
    useLayoutEffect: () => undefined,
  };
});

import { GoalField } from "../src/components/profile-fields";

type AnyElement = { props: Record<string, unknown> };

function find(node: ReactNode, match: (props: Record<string, unknown>) => boolean): AnyElement | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement(child)) continue;
    const props = child.props as Record<string, unknown> & { children?: ReactNode };
    if (match(props)) return { props };
    const inside = find(props.children, match);
    if (inside) return inside;
  }
  return undefined;
}

function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (isValidElement(child)) return text((child.props as { children?: ReactNode }).children);
      return "";
    })
    .join("");
}

describe("goal Other box", () => {
  it("keeps the goal form open when Other is emptied to type a new amount", () => {
    hooks.slots = [];
    const props = { defaultValue: 30, onValueChange: vi.fn() };
    const render = () => {
      hooks.next = 0;
      return GoalField(props);
    };

    expect(text(render())).toContain("Remove goal");

    const other = find(render(), (p) => p["aria-label"] === "Custom goal in millions of tokens")!;
    (other.props.onChange as (e: { target: { value: string } }) => void)({ target: { value: "" } });

    const after = render();
    expect(text(after)).toContain("Remove goal");
    expect(text(after)).toContain("Resets");
    expect(other.props.required).toBe(true);
    expect(props.onValueChange).not.toHaveBeenCalledWith(null);
  });
});
