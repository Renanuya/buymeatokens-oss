import { readFileSync } from "node:fs";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The creator page's own parts: the pinned pay column, "Show more", the title and amount on the payment card, and
// deleting a reply.

const h = vi.hoisted(() => ({ slots: [] as unknown[], next: 0, live: false, reply: vi.fn(), custom: "" }));
vi.mock("../src/app/dashboard/support-actions", () => ({ likeSupportAction: vi.fn(), replyToSupportAction: h.reply }));
vi.mock("../src/app/[username]/actions", () => ({ confirmUsdcPayment: vi.fn(), startCheckout: vi.fn(), startPaypal: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
// With `live` on, a component can be called as a function: its state is kept in `slots` between calls.
// Called as functions here, components have no context to read the language from.
vi.mock("#language", async () => {
  const { ENGLISH } = await import("../src/lib/i18n/text");
  return { useT: () => ENGLISH };
});
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = (initial: unknown) => {
    const i = h.next++;
    if (!(i in h.slots)) h.slots[i] = initial;
    return [h.slots[i], (value: unknown) => (h.slots[i] = value)];
  };
  return {
    ...react,
    useState: (initial: unknown) => (h.live ? slot(initial) : initial === "" && h.custom ? react.useState(h.custom) : react.useState(initial)),
    useRef: (initial: unknown) => (h.live ? slot({ current: initial })[0] : react.useRef(initial)),
    useEffect: (...args: Parameters<typeof react.useEffect>) => (h.live ? undefined : react.useEffect(...args)),
    useTransition: () => (h.live ? [false, (run: () => unknown) => void run()] : react.useTransition()),
  };
});

import { SupportForm } from "../src/app/[username]/support-form";
import { CreatorPageBody, SUPPORTERS_MAX, SUPPORTERS_SHOWN, type CreatorPageModel } from "../src/components/creator-page";
import { ProjectCard } from "../src/components/creator-profile";
import { pinTop } from "../src/components/pinned-column";
import { SupportThread } from "../src/components/support-thread";
import { bundleTile } from "../src/components/support-controls";
import type { Socials } from "../src/lib/socials";

beforeEach(() => {
  Object.assign(h, { slots: [], next: 0, live: false, custom: "" });
  h.reply.mockReset().mockResolvedValue({ ok: true });
});

const PAGE: CreatorPageModel = {
  username: "maker",
  name: "Maker",
  avatarUrl: null,
  bio: "",
  tokenUse: "",
  thankYou: "",
  projectUrl: null,
  projectName: null,
  socials: {} as Socials,
  goal: null,
  lifetimeFreeAt: null,
  contributor: false,
  articles: [],
  stats: { units: 0, supporters: 0 },
  hideNumbers: false,
  amounts: [5, 10, 25],
  repo: null,
  supporters: [],
  payments: { cardEnabled: true, paypalEnabled: false, usdcAddress: null, disabledReason: null },
};
const supporters = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `d${i}`, name: "Ada", units: 1, message: "", at: 0, reply: null, repliedAt: null, likedAt: null }));
const body = (page: Partial<CreatorPageModel>, props = {}) => renderToStaticMarkup(<CreatorPageBody page={{ ...PAGE, ...page }} {...props} />);

describe("the name", () => {
  it("ends in one period, on the page and in the editor", () => {
    const heading = (html: string) => html.match(/<h[12][^>]*>(.*?)<\/h[12]>/)?.[1];
    expect(heading(body({ name: "Maker" }))).toBe("Maker.");
    expect(heading(body({ name: "Ali U." }))).toBe("Ali U.");
    expect(heading(body({ name: "Ali U." }, { edit: (_: string, content: ReactNode) => content }))).toBe("Ali U.");
  });
});

describe("the pinned pay column", () => {
  const START = 121;
  /** Scrolls a page like a browser would, and returns where the column's top edge is drawn after each step. */
  const scroll = (height: number, viewport: number, steps: number[]) => {
    let y = 0;
    let top = pinTop({ top: -Infinity, scrolled: 0, start: START, height, viewport });
    return steps.map((by) => {
      y = Math.max(0, y + by);
      top = pinTop({ top, scrolled: by, start: START - y, height, viewport });
      return Math.max(START - y, top);
    });
  };

  it.each([600, 700, 760, 900, 1000, 1100])("brings the end of a 1025px column into a window of %ipx, and its start back", (viewport) => {
    const [down, far, up] = scroll(1025, viewport, [600, 1400, -600]);
    expect(down + 1025).toBeLessThanOrEqual(viewport - 24);
    expect(far).toBe(down);
    expect(up).toBeGreaterThanOrEqual(Math.min(32, viewport - 1025 - 24));
    if (viewport < 1049) expect(up).toBeGreaterThan(0);
  });

  it("keeps a column that fits where it starts", () => {
    expect(scroll(678, 900, [50, 1000, -300])).toEqual([121, 121, 121]);
    expect(scroll(500, 700, [1000, -300])).toEqual([32, 32]);
  });

  it("moves with the page while part of it is out of view, without a jump", () => {
    expect(scroll(1025, 900, [50, 50, 50, 50, 500, -40, -40])).toEqual([71, 21, -29, -79, -149, -109, -69]);
  });

  it("stays put when the card grows while it is pinned", () => {
    const at = { scrolled: 0, start: -2000, viewport: 900 };
    const top = pinTop({ ...at, top: -Infinity, height: 1025 });
    expect(pinTop({ ...at, top, height: 1060 })).toBe(top);
  });
});

describe("a page's totals", () => {
  const text = (stats: CreatorPageModel["stats"]) => body({ stats }).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");

  it("leaves zeros out and invites the first supporter", () => {
    const empty = text({ units: 0, supporters: 0 });
    expect(empty).not.toMatch(/AI tokens received|\| supporters?\||\|\s*0\s*\|/);
    expect(empty).toContain("|Supporters|");
    expect(empty).toMatch(/Support Maker(&#x27;|')s work/);
  });

  it("shows them from the first support on", () => {
    const html = text({ units: 3, supporters: 1 });
    expect(html).toContain("AI tokens received");
    expect(html).toMatch(/\| supporter\|/);
    expect(html).toMatch(/\|Supporters\| 1\|/);
  });
});

describe("the supporters list", () => {
  it("offers the rest when there are more than it shows", () => {
    expect(body({ supporters: supporters(SUPPORTERS_SHOWN), stats: { units: 1, supporters: 143 } })).toMatch(/href="\/maker\?supporters=120"[^>]*>Show more</);
  });

  it("doesn't when everything shows, at the limit, or while the page is edited or previewed", () => {
    const more = { supporters: supporters(SUPPORTERS_SHOWN), stats: { units: 1, supporters: 143 } };
    expect(body({ ...more, stats: { units: 1, supporters: SUPPORTERS_SHOWN } })).not.toContain("Show more");
    expect(body({ supporters: supporters(SUPPORTERS_MAX), stats: { units: 1, supporters: 5000 } })).not.toContain("Show more");
    expect(body(more, { preview: true })).not.toContain("Show more");
    expect(body(more, { preview: true, edit: (_: unknown, content: ReactNode) => content })).not.toContain("Show more");
  });
});

describe("a long name", () => {
  it("gets a size that fits its longest word, and a short one keeps the usual size", () => {
    expect(body({ name: "Ada Featherstonehaugh" })).toMatch(/<h1 style="font-size:min\(clamp\(2rem, 3vw, 3rem\), max\(1\.25rem, 10\.10cqi\)\)"/);
    expect(body({ name: "Lena Fischer" })).toContain('<h1 class="display');
  });
});

describe("the payment card", () => {
  const form = () =>
    renderToStaticMarkup(
      <SupportForm username="maker" displayName="Alexander" avatarUrl={null} cardEnabled paypalEnabled={false} usdcAddress={null} disabledReason={null} />,
    );

  it("marks the tile of an amount that can't be paid, in the field's own unit", () => {
    h.custom = "1000";
    const html = form();
    expect(html).toContain(bundleTile("regular", true, true).trim());
    expect(html).not.toContain(bundleTile("regular", true));
    expect(html).toContain("Enter a whole number from 1 to 500.");
    h.custom = "42";
    expect(form()).toContain(bundleTile("regular", true));
  });

  it("shows the whole title", () => {
    expect(form()).toMatch(/<p class="(?![^"]*truncate)[^"]*">Buy Alexander some AI tokens/);
  });
});

describe("GitHub numbers", () => {
  it("line up by the card's own width, not the window's", () => {
    const stats = { stars: 1, forks: 2, openIssues: 3, openPulls: 4, description: "", language: null, pushedAt: null, fullName: "a/b" } as never;
    const html = renderToStaticMarkup(<ProjectCard url="https://github.com/a/b" name="b" stats={stats} />);
    expect(html).toContain("@container");
    expect(html).not.toContain("sm:grid-cols-4");
  });
});

describe("the project's name", () => {
  it("gets a second line, and a long word breaks inside the card", () => {
    const html = renderToStaticMarkup(<ProjectCard url="https://github.com/a/b" name="Buy Me a Tokens" stats={null} />);
    expect(html).toMatch(/<p class="(?![^"]*truncate)[^"]*line-clamp-2 wrap-anywhere[^"]*">Buy Me a Tokens</);
  });
});

describe("deleting a reply", () => {
  const props = { donationId: "d1", supporterName: "Ada", reply: "Thank you!", repliedAt: 1, liked: false, creator: { name: "Maker", avatarUrl: null }, owner: true };
  const view = () => {
    h.next = 0;
    return SupportThread(props);
  };
  type El = ReactElement<{ children?: ReactNode; onClick?: () => void }>;
  const buttons = (node: ReactNode): El[] => {
    if (Array.isArray(node)) return node.flatMap(buttons);
    if (!isValidElement(node)) return [];
    const el = node as El;
    return [...(el.props.onClick ? [el] : []), ...buttons(el.props.children)];
  };
  const press = (label: string) => buttons(view()).find((b) => [b.props.children].flat().includes(label))!.props.onClick!();

  it("asks once before the reply is gone", async () => {
    h.live = true;
    press("Delete");
    expect(h.reply).not.toHaveBeenCalled();
    press("Cancel");
    expect(h.reply).not.toHaveBeenCalled();
    press("Delete");
    press("Delete");
    expect(h.reply).toHaveBeenCalledExactlyOnceWith("d1", "");
  });
});

describe("the first things on a creator page", () => {
  it("show without waiting for a script", () => {
    const source = readFileSync(new URL("../src/components/creator-page.tsx", import.meta.url), "utf8");
    expect(source).not.toMatch(/<Reveal\b/);
    const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
    // Hidden only as the animation's first frame, so it always ends visible.
    expect(css).toMatch(/\[data-rise\] \{ animation: rise [^}]* backwards; \}/);
    expect(css).not.toMatch(/\.js \[data-rise\]/);
  });
});
