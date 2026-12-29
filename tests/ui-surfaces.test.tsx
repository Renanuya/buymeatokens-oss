import { readFileSync } from "node:fs";
import { isValidElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// No DOM here: effects are collected instead of run, and refs point at a stand-in <dialog>.
const hooks = vi.hoisted(() => ({ effects: [] as (() => void | (() => void))[], ref: null as unknown }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useRef: () => ({ current: hooks.ref }),
  useEffect: (run: () => void) => void hooks.effects.push(run),
}));
vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (node: unknown) => node,
}));

import { EmptyState } from "../src/components/empty-state";
import { PageTitle } from "../src/components/page-title";
import { Badge } from "../src/components/ui/badge";
import { Card, CardHead } from "../src/components/ui/card";
import { Dialog } from "../src/components/ui/dialog";
import { IconTile } from "../src/components/ui/icon-tile";
import { Pill, Status } from "../src/components/ui/status";

const html = renderToStaticMarkup;

describe("Card", () => {
  it.each([
    ["standard", "card card-inset"],
    ["compact", "card card-compact"],
    ["none", "card"],
  ] as const)("takes its %s inset from the shared class", (inset, classes) => {
    expect(html(<Card inset={inset} />)).toBe(`<div class="${classes}"></div>`);
  });

  it("can be another element and passes native props on", () => {
    expect(html(<Card as="section" inset="none" aria-label="Preview" className="h-full">x</Card>)).toBe(
      '<section class="card h-full" aria-label="Preview">x</section>',
    );
  });

  it("has a heading with room for one more thing", () => {
    expect(html(<CardHead title="Conversion"><i>+1</i></CardHead>)).toMatch(/<h2 [^>]*>Conversion<\/h2><i>\+1<\/i><\/div>$/);
  });
});

describe("Status, Pill and IconTile", () => {
  it("colors the dot by state and hides it from screen readers", () => {
    for (const state of ["on", "warning", "off"] as const) {
      expect(html(<Status state={state} />)).toMatch(new RegExp(`^<span aria-hidden="true" class="[^"]*\\bbg-dot-${state}"></span>$`));
    }
  });

  it("gives a pill and a tile one look per tone", () => {
    expect(html(<Pill tone="accent">+2 pts</Pill>)).toContain("bg-lilac-soft text-accent-text");
    expect(html(<Pill tone="quiet">-2 pts</Pill>)).toContain("bg-tile text-muted");
    expect(html(<IconTile size="sm" tone="soft" />)).toContain("size-9 rounded-[10px] bg-lilac-soft text-accent-text");
    expect(html(<IconTile size="lg" tone="strong" />)).toContain("size-12 rounded-[14px] bg-lilac text-ink");
  });
});

describe("Badge", () => {
  it("has one shape and icon size for every tone, and is a link only with an address", () => {
    const shape = /class="inline-flex items-center gap-1\.5 rounded-full border border-transparent px-2\.5 py-1 text-xs font-semibold whitespace-nowrap /;
    for (const tone of ["foil", "night", "lilac"] as const) {
      const badge = html(<Badge tone={tone} icon="pencil">Writer</Badge>);
      expect(badge).toMatch(shape);
      expect(badge).toMatch(/^<span .*<svg [^>]*\bsize-3 /);
    }
    expect(html(<Badge tone="foil" icon="award" href="/about">Early supporter</Badge>)).toMatch(/^<a .*href="\/about"/);
  });
});

describe("EmptyState", () => {
  it("is a card by default and a dashed box with an icon inside one", () => {
    expect(html(<EmptyState title="None" hint="Yet">go</EmptyState>)).toMatch(/^<div class="card .*<div class="mt-5 flex justify-center">go<\/div><\/div>$/);
    const inline = html(<EmptyState variant="inline" icon={<svg />} title="None" hint="Yet">go</EmptyState>);
    expect(inline).toContain("border-dashed");
    expect(inline).toContain("<svg></svg></span>");
    // Not wrapped: the share buttons set their own width in the column.
    expect(inline).toMatch(/Yet<\/p>go<\/div>$/);
  });
});

describe("PageTitle", () => {
  it("leaves out the introduction's box when there is none", () => {
    expect(html(<PageTitle eyebrow="Leaderboard" title="Most supported." />)).toMatch(/<\/h1><\/div>$/);
    expect(html(<PageTitle eyebrow="a" title="b"><p>Intro</p></PageTitle>)).toContain("<p>Intro</p></div></div>");
  });
});

describe("Dialog", () => {
  afterEach(() => vi.unstubAllGlobals());

  function open(onClose = () => {}) {
    const body = { style: { overflow: "scroll" } };
    const opener = { focus: vi.fn() };
    const document: { body: unknown; activeElement: unknown } = { body, activeElement: opener };
    const el = {
      showModal: vi.fn(() => void (document.activeElement = "inside the dialog")),
      close: vi.fn(() => void (document.activeElement = body)),
    };
    vi.stubGlobal("document", document);
    hooks.effects = [];
    hooks.ref = el;
    const node = Dialog({ onClose, className: "max-w-[400px]", "aria-labelledby": "t", children: "x" }) as unknown as ReactElement<ComponentProps<"dialog">>;
    expect(isValidElement(node)).toBe(true);
    const cleanup = hooks.effects[0]() as () => void;
    return { document, body, opener, el, node, cleanup };
  }

  it("locks the page behind while it is open and gives scroll and focus back", () => {
    const { body, opener, el, cleanup } = open();
    expect(el.showModal).toHaveBeenCalledOnce();
    expect(body.style.overflow).toBe("hidden");
    cleanup();
    expect(el.close).toHaveBeenCalledOnce();
    expect(body.style.overflow).toBe("scroll");
    expect(opener.focus).toHaveBeenCalledOnce();
  });

  it("leaves the focus alone when it has already been moved on", () => {
    const { document, opener, el, cleanup } = open();
    el.close.mockImplementation(() => void (document.activeElement = "somewhere else"));
    cleanup();
    expect(opener.focus).not.toHaveBeenCalled();
  });

  it("asks its owner to close on Escape instead of closing itself", () => {
    const onClose = vi.fn();
    const { node, el } = open(onClose);
    const event = { preventDefault: vi.fn() };
    node.props.onCancel!(event as never);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(el.close).not.toHaveBeenCalled();
    expect(node.props).toMatchObject({ "aria-labelledby": "t", className: expect.stringMatching(/^dialog-card .* max-w-\[400px\]$/) });
  });

  it("is not what the Terms gate uses: that one can't be dismissed", () => {
    const gate = readFileSync(new URL("../src/components/consent-gate.tsx", import.meta.url), "utf8");
    expect(gate).not.toMatch(/ui\/dialog|<dialog|showModal|onCancel|onClose|Escape"/);
    expect(gate).toContain("inert={blocked}");
  });
});
