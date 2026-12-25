import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SocialFields } from "../src/components/profile-fields";
import { Checkbox, Field, Input, InputGroup, Textarea } from "../src/components/ui/field";
import { Select } from "../src/components/ui/select";

vi.mock("../src/app/draft-actions", () => ({ draftWithAiAction: vi.fn() }));

const attr = (html: string, tag: string, name: string) =>
  html.match(new RegExp(`<${tag}\\b[^>]*?\\s${name}="([^"]*)"`))?.[1];

describe("Field", () => {
  it("ties the label to the control and adds nothing else when there is nothing to say", () => {
    const html = renderToStaticMarkup(
      <Field id="email" label="Email">
        {(control) => <Input {...control} name="email" type="email" required />}
      </Field>,
    );
    expect(html).toBe(
      '<div><label for="email" class="label">Email</label><input id="email" type="email" required="" class="field" name="email"/></div>',
    );
  });

  it("marks optional fields the same way everywhere", () => {
    const html = renderToStaticMarkup(
      <Field id="country" label="Country" optional>
        {(control) => <Input {...control} />}
      </Field>,
    );
    expect(html).toContain('Country <span class="font-normal text-muted">(optional)</span></label>');
  });

  it("describes the control with its hint", () => {
    const html = renderToStaticMarkup(
      <Field id="name" label="Name" hint="You can change it later.">
        {(control) => <Input {...control} />}
      </Field>,
    );
    expect(attr(html, "input", "aria-describedby")).toBe("name-hint");
    expect(html).toContain('<p id="name-hint" class="hint">You can change it later.</p>');
    expect(html).not.toContain("aria-invalid");
  });

  it("shows the error in the hint's place, last in the field, and marks the control invalid", () => {
    const html = renderToStaticMarkup(
      <Field id="name" label="Name" hint="You can change it later." error="Too long.">
        {(control) => <Textarea {...control} rows={2} />}
      </Field>,
    );
    expect(attr(html, "textarea", "aria-describedby")).toBe("name-error");
    expect(attr(html, "textarea", "aria-invalid")).toBe("true");
    expect(html).not.toContain("name-hint");
    expect(html.indexOf('id="name-error"')).toBeGreaterThan(html.indexOf("</textarea>"));
    // aria-describedby announces it; a role would announce it twice.
    expect(html).not.toContain("role=");
  });
});

describe("Select", () => {
  it("draws the site's arrow in place of the browser's, and keeps the layout classes off the field", () => {
    const html = renderToStaticMarkup(
      <Select name="category" aria-label="Category" defaultValue="Web" className="flex-auto">
        <option value="">All</option>
        <option>Web</option>
      </Select>,
    );
    expect(attr(html, "div", "class")).toBe("relative flex-auto");
    expect(attr(html, "select", "class")).toMatch(/^field field-fixed .*\bappearance-none\b/);
    expect(attr(html, "select", "name")).toBe("category");
    expect(html).toContain('<option selected="">Web</option>');
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[^>]*pointer-events-none/);
  });
});

describe("InputGroup", () => {
  it("carries data-invalid only while invalid, since the styles match the attribute with any value", () => {
    expect(renderToStaticMarkup(<InputGroup title="Link" />)).toBe('<div title="Link" class="field-group"></div>');
    expect(renderToStaticMarkup(<InputGroup invalid={false} />)).not.toContain("data-invalid");
    expect(renderToStaticMarkup(<InputGroup invalid className="overflow-hidden" />)).toBe(
      '<div data-invalid="true" class="field-group overflow-hidden"></div>',
    );
  });
});

describe("Checkbox", () => {
  it("is a real, named checkbox inside its label", () => {
    const html = renderToStaticMarkup(
      <Checkbox name="confirmAge" required checked={false} onChange={() => {}}>
        I am at least 18 years old.
      </Checkbox>,
    );
    expect(html).toMatch(/^<label [^>]*><input type="checkbox"[^>]*name="confirmAge"[^>]*\/><span [^>]*>I am at least 18 years old\.<\/span><\/label>$/);
    expect(html).toContain('required=""');
    expect(html).not.toContain('checked=""');
  });

  it("shows its edge in both themes, ticked and not", () => {
    const box = (checked: boolean) =>
      renderToStaticMarkup(
        <Checkbox checked={checked} onChange={() => {}}>
          Yes
        </Checkbox>,
      );
    expect(box(true)).toContain("border-focus");
    expect(box(false)).toContain(" hover:border-field-hover-edge");
  });
});

describe("social links", () => {
  it("keep a hidden label and their submitted name on each network", () => {
    const html = renderToStaticMarkup(<SocialFields defaultValue={{}} />);
    const id = html.match(/<label for="([^"]+-github)" class="sr-only">GitHub<\/label>/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<input id="${id}"[^>]* name="social_github"`));
  });
});
