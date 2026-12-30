import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/[username]/actions", () => ({ startCheckout: vi.fn(), startPaypal: vi.fn() }));

import { SupportForm } from "../src/app/[username]/support-form";
import { SCHEMES, contrast, token } from "./fixtures/theme-colors";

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
    // The shared field, which brings its own placeholder colour.
    expect(html).toMatch(/<textarea[^>]* class="field (?![^"]*placeholder:)/);
    for (const scheme of SCHEMES) expect(contrast(token("placeholder", scheme), token("surface", scheme)), scheme).toBeGreaterThanOrEqual(4.5);
  });
});
