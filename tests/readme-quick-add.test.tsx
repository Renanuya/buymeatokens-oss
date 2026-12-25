import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/app/readme-badge-actions", () => ({ startReadmeBadgeAction: async () => undefined }));

import { README_ACCESS_NOTE, ReadmeQuickAdd } from "../src/components/readme-quick-add";
import { readmeBadgeNotice } from "../src/lib/readme-badge";
import { mayAddAfterSave, withoutReadmeAnswer, type ReadmeCheck } from "../src/lib/readme-check";

const SHA = "b".repeat(40);

describe("Add to README on the Page tab", () => {
  it("offers the saved project's README, coming back to the project", () => {
    const html = renderToStaticMarkup(<ReadmeQuickAdd repo="maker/tool" badgeSrc="/api/badge/maker" check={null} unsaved={false} />);
    expect(html).toContain("maker/tool");
    expect(html).toContain('src="/api/badge/maker"');
    expect(html).toContain('name="back" value="/dashboard/settings"');
    expect(html).toContain('name="style" value="button"');
    expect(html).toMatch(/<button type="submit"[^>]*>.*Add to README/);
    expect(html).not.toMatch(/<button[^>]*disabled/);
    expect(html).toContain(README_ACCESS_NOTE);
  });

  it("offers to save first while the page has unsaved changes, and can be pressed", () => {
    const html = renderToStaticMarkup(<ReadmeQuickAdd repo="maker/tool" badgeSrc="/api/badge/maker" check={null} unsaved />);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>.*Save and add/);
    expect(html).not.toMatch(/<button[^>]*disabled/);
    // Nothing that could go to GitHub before the save.
    expect(html).not.toContain("<form");
  });

  it("says how the last try went, with a link to the commit", () => {
    const notice = readmeBadgeNotice({ readme: "added", sha: SHA, place: "links" }, "maker/tool");
    const html = renderToStaticMarkup(<ReadmeQuickAdd repo="maker/tool" badgeSrc="/api/badge/maker" check={{ repo: "maker/tool", notice: notice! }} unsaved={false} />);
    expect(html).toContain("next to your other support links");
    expect(html).toContain(`href="https://github.com/maker/tool/commit/${SHA}"`);
    expect(html).toContain('role="status"');
  });

  const already = { repo: "maker/tool", notice: readmeBadgeNotice({ readme: "already", repo: "maker/tool" }, "maker/tool")! };
  const quickAdd = (repo: string, unsaved: boolean, check: ReadmeCheck | null = already) =>
    renderToStaticMarkup(<ReadmeQuickAdd repo={repo} badgeSrc="/api/badge/maker" check={check} unsaved={unsaved} />);

  it("shows a badge that is there as a state, with nothing left to press", () => {
    const html = quickAdd("Maker/Tool", false);
    expect(html).toContain("already has your badge");
    expect(html).not.toContain("<button");
  });

  it("starts fresh for another project before it is saved, and knows the first one again on the way back", () => {
    const other = quickAdd("maker/other", true);
    expect(other).not.toContain("already has your badge");
    expect(other).toContain("maker/other");
    expect(other).toMatch(/<button[^>]*>.*Save and add/);
    expect(other).not.toMatch(/<button[^>]*disabled/);
    expect(quickAdd("maker/other", false)).toContain("Add to README");
    expect(quickAdd("maker/tool", false)).toContain("already has your badge");
  });

  it("keeps the button beside an error, to try again", () => {
    const html = quickAdd("maker/tool", false, { repo: "maker/tool", notice: readmeBadgeNotice({ readme: "github" }, "maker/tool")! });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Add to README");
  });
});

describe("an answer about one repository", () => {
  it("is never told about another one", () => {
    // The project was changed and saved while the answer was on its way, or while it was still in the address.
    expect(readmeBadgeNotice({ readme: "already", repo: "maker/old" }, "maker/new")).toBeNull();
    expect(readmeBadgeNotice({ readme: "added", sha: SHA, repo: "maker/old" }, "maker/new")).toBeNull();
    expect(readmeBadgeNotice({ readme: "already", repo: "Maker/Old" }, "maker/old")?.text).toContain("already has your badge");
    // "Your project changed" is about exactly that, so it does show.
    expect(readmeBadgeNotice({ readme: "changed", repo: "maker/old" }, "maker/new")?.text).toContain("changed in the meantime");
  });

  it("leaves the page's address once read, and only it", () => {
    expect(withoutReadmeAnswer(`https://x.test/dashboard/settings?readme=added&repo=a%2Fb&sha=${SHA}&place=end&tab=1#project`)).toBe("/dashboard/settings?tab=1#project");
    expect(withoutReadmeAnswer("https://x.test/dashboard/settings?place=1#project")).toBeNull();
  });
});

describe("Save and add", () => {
  const url = "https://github.com/maker/new";
  it("goes on to GitHub only for the repository it was pressed for, once that is what is saved", () => {
    expect(mayAddAfterSave("maker/new", url, { landed: true, unsaved: false })).toBe(true);
    expect(mayAddAfterSave(null, url, { landed: true, unsaved: false })).toBe(false);
    // Typed on while saving, a page that never showed the save, or another project saved.
    expect(mayAddAfterSave("maker/new", url, { landed: true, unsaved: true })).toBe(false);
    expect(mayAddAfterSave("maker/new", url, { landed: false, unsaved: false })).toBe(false);
    expect(mayAddAfterSave("maker/new", "https://github.com/maker/old", { landed: true, unsaved: false })).toBe(false);
  });
});
