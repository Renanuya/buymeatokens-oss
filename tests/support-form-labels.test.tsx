import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/[username]/actions", () => ({ startCheckout: vi.fn(), startPaypal: vi.fn() }));

import { SupportForm } from "../src/app/[username]/support-form";
import { contrast, darkCardBackground, token } from "./fixtures/theme-colors";

const props = { username: "demo", displayName: "Demo", avatarUrl: null, cardEnabled: true, paypalEnabled: false, usdcAddress: null, disabledReason: null };

describe("supporter name and message fields", () => {
  const html = renderToStaticMarkup(<SupportForm {...props} />);

  it.each([
    ["input", "Your name"],
    ["textarea", "Message"],
  ])("the %s has the persistent visible label %s", (tag, text) => {
    const [, id] = html.match(new RegExp(`<label for="([^"]+)" class="label">${text}</label>`)) ?? [];
    expect(id).toBeDefined();
    expect(html).toContain(`<${tag} id="${id}"`);
  });

  it("draws the message hint at 4.5:1 or better on the field, in both themes", () => {
    expect(html).toMatch(/<textarea[^>]* class="support-card-field field [^"]*placeholder:text-muted/);
    expect(contrast(token("muted", "light"), token("surface", "light"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("muted", "dark"), darkCardBackground("support-card-field"))).toBeGreaterThanOrEqual(4.5);
  });
});
