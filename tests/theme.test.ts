import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readTheme, selectTheme, THEME_KEY, THEME_SCRIPT } from "../src/lib/theme";

afterEach(() => vi.unstubAllGlobals());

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

describe("theme selection", () => {
  it("returns to the system preference after an explicit choice", () => {
    const dataset: Record<string, string> = {};
    const storage = new Map<string, string>();
    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });

    expect(readTheme()).toBe("system");
    selectTheme("dark");
    expect(readTheme()).toBe("dark");
    expect(storage.get(THEME_KEY)).toBe("dark");

    selectTheme("system");
    expect(readTheme()).toBe("system");
    expect(dataset).not.toHaveProperty("theme");
    expect(storage.has(THEME_KEY)).toBe(false);
  });
});
