import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SubmitButton } from "../src/components/submit-button";
import { Button, buttonClass, type ButtonLook, type ButtonSize } from "../src/components/ui/button";
import { IconButton } from "../src/components/ui/icon-button";
import { Chip } from "../src/components/ui/chip";
import { TabLinks } from "../src/components/ui/tab-links";
import { TextButton, TextLink } from "../src/components/ui/text-link";

const form = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", async (importOriginal) => ({ ...(await importOriginal<typeof import("react-dom")>()), useFormStatus: () => form }));

const html = (element: ReactElement) => renderToStaticMarkup(element);
const classOf = (element: ReactElement) => html(element).match(/class="([^"]*)"/)?.[1];

// next/link and a plain <a> render the same HTML, so the element type is what tells them apart.
type Rendered = ReactElement<Record<string, unknown>>;
function linkType(href: string, more: { download?: boolean; target?: string } = {}) {
  let element = Button({ look: "primary", href, children: "Go", ...more }) as Rendered;
  while (typeof element.type === "function") element = (element.type as (props: object) => Rendered)(element.props);
  return element.type === "a" ? "a" : "next/link";
}

const LOOKS: Record<ButtonLook, string> = {
  primary: "btn-dark",
  brand: "btn-iris",
  secondary: "btn-line",
  ghost: "btn-ghost",
  danger: "btn-danger",
  "on-dark": "preview-light btn-on-dark",
};
const SIZES: ButtonSize[] = ["xs", "sm", "md", "lg", "xl"];

describe("Button", () => {
  it("gives every look and size its classes, the same as buttonClass", () => {
    for (const [look, base] of Object.entries(LOOKS) as [ButtonLook, string][]) {
      for (const size of SIZES) {
        const expected = `${base} btn-${size}`;
        expect(buttonClass(look, size)).toBe(expected);
        expect(classOf(<Button look={look} size={size} type="button">Go</Button>)).toBe(expected);
        expect(classOf(<Button look={look} size={size} href="/apply">Go</Button>)).toBe(expected);
      }
    }
  });

  it("is 48px unless told otherwise, and adds the caller's layout classes last", () => {
    expect(buttonClass("primary")).toBe("btn-dark btn-lg");
    expect(classOf(<Button look="primary" type="button">Go</Button>)).toBe("btn-dark btn-lg");
    expect(classOf(<Button look="primary" type="button" className="mt-4 w-full">Go</Button>)).toBe("btn-dark btn-lg mt-4 w-full");
  });

  it("passes the type and native props to the button", () => {
    const button = html(<Button look="primary" type="submit" name="step" value="2" disabled aria-label="Next">Go</Button>);
    for (const attribute of ['type="submit"', 'name="step"', 'value="2"', 'disabled=""', 'aria-label="Next"']) expect(button).toContain(attribute);
    expect(html(<Button look="primary" type="button">Go</Button>)).toContain('type="button"');
    // @ts-expect-error A button must say whether it submits.
    html(<Button look="primary">Go</Button>);
  });

  it("is a link with an href", () => {
    const link = html(<Button look="secondary" href="/directory" aria-label="Directory">Go</Button>);
    expect(link).toMatch(/^<a [^>]*href="\/directory"[^>]*>Go<\/a>$/);
    expect(link).toContain('aria-label="Directory"');
    expect(link).not.toContain("type=");
  });

  it("uses next/link only for the site's own pages", () => {
    for (const href of ["/", "/apply", "/#faq", "/blog#guides", "/apiary", "?page=2"]) expect(linkType(href), href).toBe("next/link");
    for (const href of ["https://github.com", "//cdn.example.com", "mailto:a@example.com", "#payments", "/api/auth/github"])
      expect(linkType(href), href).toBe("a");
    expect(linkType("/admin/readme/export", { download: true })).toBe("a");
    expect(linkType("/apply", { download: false })).toBe("next/link");
    expect(linkType("/apply", { target: "_blank" })).toBe("a");
  });
});

describe("SubmitButton", () => {
  it("keeps className as the whole style without a look", () => {
    expect(classOf(<SubmitButton>Save</SubmitButton>)).toBe("btn-dark");
    expect(classOf(<SubmitButton className="btn-line w-full">Save</SubmitButton>)).toBe("btn-line w-full");
  });

  it("takes the shared look and size, and always submits", () => {
    expect(classOf(<SubmitButton look="danger">Delete</SubmitButton>)).toBe("btn-danger btn-lg");
    expect(classOf(<SubmitButton size="md" className="w-full">Save</SubmitButton>)).toBe("btn-dark btn-md w-full");
    expect(html(<SubmitButton look="danger" disabled>Delete</SubmitButton>)).toMatch(/^<button type="submit" disabled=""/);
  });
});

describe("SubmitButton while its form works", () => {
  it("says so in one piece with a spinner, and is busy rather than only disabled", () => {
    expect(html(<SubmitButton pendingText="Saving…">Save</SubmitButton>)).not.toContain("aria-busy");
    form.pending = true;
    try {
      const markup = html(<SubmitButton pendingText="Saving…">Save</SubmitButton>);
      expect(markup).toMatch(/^<button type="submit" disabled="" aria-busy="true"/);
      expect(markup).toMatch(/><span class="inline-flex[^"]*"><svg[^>]*aria-hidden="true"[^>]*motion-safe:animate-spin[^>]*>.*<\/svg>Saving…<\/span><\/button>$/);
    } finally {
      form.pending = false;
    }
  });
});

describe("IconButton", () => {
  it("is named by its label and never submits by accident", () => {
    const button = html(<IconButton label="Close"><svg /></IconButton>);
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-label="Close"');
    expect(button).not.toContain("title=");
    expect(html(<IconButton label="Close" title="Close"><svg /></IconButton>)).toContain('title="Close"');
  });

  it("maps size, shape and tone to classes", () => {
    const classes = (element: ReactElement) => classOf(element)?.split(" ");
    expect(classes(<IconButton label="x" />)).toEqual(expect.arrayContaining(["size-9", "rounded-lg", "text-muted"]));
    expect(classes(<IconButton label="x" size="sm" />)).toContain("size-8");
    expect(classes(<IconButton label="x" size="lg" shape="round" />)).toEqual(expect.arrayContaining(["size-10", "rounded-full"]));
    expect(classes(<IconButton label="x" tone="outline" className="ml-2" />)).toEqual(expect.arrayContaining(["border-button-edge", "ml-2"]));
  });
});

describe("TextLink", () => {
  it("maps each look to its class", () => {
    expect(classOf(<TextLink look="inline" href="/terms">Terms</TextLink>)).toBe("link-inline");
    expect(classOf(<TextLink look="quiet" href="/blog">Blog</TextLink>)).toBe("link-quiet");
    expect(html(<TextLink look="arrow" href="/directory">All</TextLink>)).toBe('<a class="link-arrow" href="/directory">All</a>');
    expect(classOf(<TextLink look="arrow" href="/directory" className="mt-8">All</TextLink>)).toBe("link-arrow mt-8");
  });
});

describe("TextButton", () => {
  it("looks like the link and keeps its type and layout classes", () => {
    const markup = html(<TextButton look="quiet" type="submit" className="mt-2">Log out</TextButton>);
    expect(markup).toMatch(/^<button class="link-quiet [^"]* mt-2" type="submit">Log out<\/button>$/);
    expect(html(<TextButton look="inline" type="button" disabled>Undo</TextButton>)).toContain('disabled=""');
  });
});

describe("Chip and TabLinks", () => {
  it("renders a chip as a button or a link, and marks the picked one", () => {
    expect(html(<Chip type="button">nova</Chip>)).toMatch(/^<button class="[^"]*border-button-edge[^"]*" type="button">nova<\/button>$/);
    expect(html(<Chip href="#costs" picked>Costs</Chip>)).toMatch(/^<a class="[^"]*choice-selected" href="#costs">/);
  });

  it("marks only the open tab as the current page", () => {
    const markup = html(<TabLinks label="Period" items={[{ href: "/a", label: "A", current: false }, { href: "/b", label: "B", current: true }]} />);
    expect(markup).toContain("flex-wrap");
    expect(markup).not.toContain("overflow-x-auto");
    expect(markup.match(/bg-action text-on-action/g)).toHaveLength(1);
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
    expect(markup).toMatch(/<a aria-current="page"[^>]*href="\/b"|<a[^>]*href="\/b"[^>]*aria-current="page"/);
  });

  it("keeps the section navigation as named links with one current destination", () => {
    const links = html(<TabLinks label="Status" variant="section" scroll={false} items={[
      { href: "/roadmap", label: "Planned", current: true },
      { href: "/roadmap/shipped", label: "Shipped", current: false },
    ]} />);
    expect(links).toContain('<nav aria-label="Status"');
    expect(links.match(/aria-current="page"/g)).toHaveLength(1);
    expect(links).toMatch(/<a [^>]*aria-current="page"[^>]*>Planned<\/a>/);
    expect(links).toContain('href="/roadmap/shipped"');
    expect(links).not.toMatch(/role="tab|scroll=|bg-action/);
    expect(html(<Chip href="https://example.org/" scroll={false}>Outside</Chip>)).not.toContain("scroll=");
  });
});
