import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackBadgeCopy } from "../src/app/dashboard/badge-actions";
import { CopyFailure } from "../src/components/copy-failure";
import * as oldField from "../src/components/copy-field";
import { LegalReviewDialog } from "../src/components/legal-review-dialog";
import * as oldPreview from "../src/components/readme-preview";
import { Button } from "../src/components/ui/button";
import { CopyButton, CopyIconButton } from "../src/components/ui/copy-button";
import { iconButtonClass } from "../src/components/ui/icon-button";
import { nextSegmentedIndex, Segmented } from "../src/components/ui/segmented";
import { SwatchPicker } from "../src/components/ui/swatch-picker";
import { Switch } from "../src/components/ui/switch";

// No DOM environment is set up in this repo, so controls are called directly. While `hooks.on`, useState and
// useRef keep their values here between calls, which is enough to click a button and look at it again.
const hooks = vi.hoisted(() => ({ on: false, slots: [] as unknown[], next: 0 }));
// Called as functions here, components have no context to read the language from.
vi.mock("#language", async () => {
  const { ENGLISH } = await import("../src/lib/i18n/text");
  return { useT: () => ENGLISH };
});
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  const slot = (initial: unknown) => {
    const i = hooks.next++;
    if (!(i in hooks.slots)) hooks.slots[i] = initial;
    return i;
  };
  return {
    ...actual,
    useId: () => (hooks.on ? "control" : actual.useId()),
    useState: (initial: unknown) => {
      if (!hooks.on) return actual.useState(initial);
      const i = slot(initial);
      return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = value; }];
    },
    useRef: (initial: unknown) => (hooks.on ? hooks.slots[slot({ current: initial })] : actual.useRef(initial)),
    useEffect: (effect: () => void, deps?: unknown[]) => (hooks.on ? undefined : actual.useEffect(effect, deps)),
  };
});
vi.mock("@/app/dashboard/badge-actions", () => ({ trackBadgeCopy: vi.fn().mockResolvedValue(undefined) }));

type AnyElement = ReactElement<Record<string, unknown> & { children?: ReactNode }>;

function find(node: ReactNode, type: unknown, role?: string): AnyElement | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement(child)) continue;
    const element = child as AnyElement;
    const found = element.type === type && (!role || element.props.role === role) ? element : find(element.props.children, type, role);
    if (found) return found;
  }
}

describe("LegalReviewDialog", () => {
  afterEach(() => {
    hooks.on = false;
    vi.unstubAllGlobals();
  });

  it.each(["smooth", "instant"])("keeps %s scrolling separate from consent", (behavior) => {
    hooks.on = true;
    hooks.slots = [];
    vi.stubGlobal("window", { matchMedia: () => ({ matches: behavior === "instant" }) });
    const onAccept = vi.fn();
    const render = () => {
      hooks.next = 0;
      return LegalReviewDialog({ title: "Terms", children: "Document", onAccept, onClose: vi.fn() });
    };
    const region = find(render(), "div", "region")!.props;
    const viewport = { clientHeight: 200, scrollHeight: 800, scrollTop: 0, scrollTo: vi.fn() };
    (region.ref as { current: unknown }).current = viewport;
    const button = () => find(render(), Button)!.props;
    const click = (detail: number) => (button().onClick as (e: { detail: number }) => void)({ detail });
    click(1);
    expect(viewport.scrollTo).toHaveBeenCalledWith({ top: 800, behavior });
    viewport.scrollTop = 300;
    (region.onScroll as () => void)();
    click(1);
    viewport.scrollTop = 600;
    (region.onScroll as () => void)();
    click(2);
    const preventDefault = vi.fn();
    (button().onKeyDown as (e: unknown) => void)({ key: "Enter", repeat: true, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(onAccept).not.toHaveBeenCalled();
    click(1);
    expect(onAccept).toHaveBeenCalledOnce();
  });
});

describe("Switch", () => {
  const html = (checked: boolean) => renderToStaticMarkup(<Switch checked={checked} label="Email me" onChange={() => {}} />);

  it("names itself and says whether it is on", () => {
    expect(html(true)).toMatch(/^<button type="button" role="switch" aria-checked="true" aria-label="Email me" class="[^"]* bg-switch-on">/);
    expect(html(true)).toContain("translate-x-6 bg-switch-on-thumb");
    expect(html(false)).toMatch(/aria-checked="false"[^>]* bg-switch-off">/);
    expect(html(false)).toContain("translate-x-1 bg-switch-thumb");
  });

  it.each([true, false])("asks for the other value when it is %s", (checked) => {
    const onChange = vi.fn();
    const button = Switch({ checked, label: "Email me", onChange }) as AnyElement;
    (button.props.onClick as () => void)();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(!checked);
  });

  it("passes other button props through", () => {
    const more = renderToStaticMarkup(<Switch checked label="Email me" onChange={() => {}} disabled aria-describedby="note" className="ml-auto" />);
    expect(more).toContain('disabled=""');
    expect(more).toContain('aria-describedby="note"');
    expect(more).toContain(' bg-switch-on ml-auto"');
  });
});

describe("SwatchPicker", () => {
  const options = [{ key: "dark", label: "Dark" }, { key: "light", label: "Light", ring: "ring-1" }] as const;
  const colors = { dark: "#1c1c1e", light: "#ffffff" };

  it("shows one picked colour, each with its name", () => {
    const html = renderToStaticMarkup(<SwatchPicker label="Badge colours" value="light" options={[...options]} colors={colors} onChange={() => {}} />);
    expect(html).toContain('role="radiogroup" aria-label="Badge colours"');
    expect(html).toMatch(/aria-checked="false" aria-label="Dark" title="Dark" class="[^"]*ring-transparent[^>]*><span[^>]*background-color:#1c1c1e/);
    expect(html).toMatch(/aria-checked="true" aria-label="Light" title="Light" class="[^"]*ring-selected-edge"><span class="[^"]*ring-1"[^>]*background-color:#ffffff/);
  });

  it("reports the colour that was clicked", () => {
    const onChange = vi.fn();
    const group = SwatchPicker({ label: "Badge colours", value: "dark", options: [...options], colors, onChange }) as AnyElement;
    ((group.props.children as AnyElement[])[1].props.onClick as () => void)();
    expect(onChange).toHaveBeenCalledExactlyOnceWith("light");
  });
});

describe.each([
  { name: "CopyButton", Button: CopyButton, resetAfter: 1500 },
  { name: "CopyIconButton", Button: CopyIconButton, resetAfter: 1600 },
])("$name", ({ Button, resetAfter }) => {
  const writeText = vi.fn();
  const render = () => {
    hooks.next = 0;
    return Button({ value: "the text", label: "Copy link", badgeStyle: "wall" });
  };
  const button = () => find(render(), "button")!;
  const click = () => (button().props.onClick as () => Promise<void>)();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    writeText.mockReset().mockResolvedValue(undefined);
    vi.mocked(trackBadgeCopy).mockClear();
    hooks.on = true;
    hooks.slots = [];
  });
  afterEach(() => {
    hooks.on = false;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it(`says "Copied" for ${resetAfter} ms`, async () => {
    expect(renderToStaticMarkup(render())).toContain("Copy link");
    const copying = click();
    expect(button().props).toMatchObject({ disabled: true, "aria-busy": true });
    await copying;
    expect(writeText).toHaveBeenCalledExactlyOnceWith("the text");
    expect(trackBadgeCopy).toHaveBeenCalledExactlyOnceWith("wall");
    expect(button().props.disabled).toBe(false);
    expect(renderToStaticMarkup(render())).toContain('<span role="status" class="sr-only">Copied to clipboard.</span>');
    expect(renderToStaticMarkup(render())).not.toContain("Copy link");
    vi.advanceTimersByTime(resetAfter - 1);
    expect(renderToStaticMarkup(render())).not.toContain("Copy link");
    vi.advanceTimersByTime(1);
    expect(renderToStaticMarkup(render())).toContain("Copy link");
  });

  it(`keeps "Copied" for the full ${resetAfter} ms when copied twice`, async () => {
    await click();
    vi.advanceTimersByTime(resetAfter - 200);
    await click();
    vi.advanceTimersByTime(resetAfter - 1);
    expect(renderToStaticMarkup(render())).toContain('<span role="status" class="sr-only">Copied to clipboard.</span>');
    vi.advanceTimersByTime(1);
    expect(renderToStaticMarkup(render())).toContain("Copy link");
  });

  it("offers another try when copying fails", async () => {
    writeText.mockRejectedValueOnce(new Error("Permission denied"));
    await click();
    expect(trackBadgeCopy).not.toHaveBeenCalled();
    const failure = find(render(), CopyFailure)!;
    expect(failure.props.triggerRef).toBe((button().props as { ref?: unknown }).ref);
    (failure.props.onRetry as () => void)();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(find(render(), CopyFailure)).toBeUndefined();
    expect(renderToStaticMarkup(render())).toContain("Copied to clipboard.");
  });
});

describe("CopyIconButton", () => {
  it("is an IconButton as high as a field, or a smaller one inside something", () => {
    expect(renderToStaticMarkup(<CopyIconButton value="x" />)).toContain(iconButtonClass({ size: "xl", tone: "outline" }));
    expect(renderToStaticMarkup(<CopyIconButton value="x" size="sm" tone="inset" />)).toContain(iconButtonClass({ size: "sm", tone: "inset" }));
    expect(iconButtonClass({ size: "xl" })).toContain("size-11");
  });
});

describe("old import paths", () => {
  it("still give the same components", () => {
    expect(oldField.CopyButton).toBe(CopyIconButton);
    expect(oldPreview.Segmented).toBe(Segmented);
    expect(oldPreview.nextSegmentedIndex).toBe(nextSegmentedIndex);
  });
});
