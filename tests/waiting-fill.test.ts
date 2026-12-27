import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWaitingFill, keepWaitingFill, waitingForEditor, waitingProject } from "../src/lib/waiting-fill";

describe("what the guided setup keeps of an agent's answer", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("hands the project to its step and the rest to the page editor, never the name and address again", () => {
    expect(keepWaitingFill({ username: "maker", name: "Maker", projectUrl: "https://github.com/a/b", bio: "Text.", problems: [{ field: "X", message: "Y" }] })).toBe(true);
    expect(waitingProject()).toEqual({ url: "https://github.com/a/b", name: "" });
    expect(waitingForEditor()).toEqual({ bio: "Text.", problems: [] });
    clearWaitingFill();
    expect(waitingProject()).toBeNull();
    expect(waitingForEditor()).toBeNull();
  });

  it("has nothing for the editor when the answer only had setup fields", () => {
    expect(keepWaitingFill({ name: "Maker", projectUrl: "https://github.com/a/b", problems: [] })).toBe(false);
    expect(waitingForEditor()).toBeNull();
  });

  it("carries on without storage, or with something else in it", () => {
    store.set("bmt:agent-fill", "{broken");
    expect(waitingForEditor()).toBeNull();
    vi.stubGlobal("sessionStorage", undefined);
    expect(keepWaitingFill({ bio: "Text.", problems: [] })).toBe(false);
    expect(waitingProject()).toBeNull();
    expect(() => clearWaitingFill()).not.toThrow();
  });
});
