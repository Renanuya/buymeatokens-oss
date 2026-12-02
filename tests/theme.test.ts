import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { THEME_KEY, THEME_SCRIPT } from "../src/lib/theme";

describe("theme before hydration", () => {
  it.each(["light", "dark"])("applies a saved %s preference", (theme) => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: (key: string) => key === THEME_KEY ? theme : null },
    });
    expect(dataset).toEqual({ theme });
  });

  it.each([null, "system", "invalid"])("lets CSS follow the system with a %s preference", (theme) => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, { document: { documentElement: { dataset } }, localStorage: { getItem: () => theme } });
    expect(dataset).toEqual({});
  });

  it("keeps system mode when storage is blocked", () => {
    const dataset = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: () => { throw new Error("Access denied"); } },
    });
    expect(dataset).toEqual({});
  });
});
