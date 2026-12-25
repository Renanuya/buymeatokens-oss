import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/session", () => ({ getCurrentUser: async () => null }));

import LoginPage from "../src/app/login/page";

const render = async (query: Record<string, string>) => renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(query) }));
const headline = (html: string) => html.match(/<h1[^>]*>(.*?)<\/h1>/)![1].replace(/<br\/?>/g, " ");

describe("the login page", () => {
  it("answers a deleted account in its headline instead of welcoming the person back", async () => {
    const html = await render({ deleted: "1" });
    expect(headline(html)).toBe("Account deleted.");
    expect(html).not.toMatch(/Welcome|Sign in to your page/);
  });

  it("shows a failed login before the headline", async () => {
    const html = await render({ error: "oauth" });
    expect(headline(html)).toBe("Welcome back.");
    const message = html.indexOf('role="alert"');
    expect(message).toBeGreaterThan(-1);
    expect(message).toBeLessThan(html.indexOf("<h1"));
  });

  it("shows neither without a reason", async () => {
    const html = await render({});
    expect(headline(html)).toBe("Welcome back.");
    expect(html).not.toContain('role="alert"');
  });
});
