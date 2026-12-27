import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closedByText, repoIssues } from "../src/lib/github";
import { loadRoadmap } from "../src/lib/roadmap";

beforeEach(() => {
  vi.stubEnv("GITHUB_TOKEN", "");
  vi.stubEnv("NEXT_PHASE", "phase-production-server");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("roadmap failure details", () => {
  it.each([403, 429])("reports HTTP %s and rate-limit timing without replacing the last roadmap", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", {
      status,
      headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1795986000", "retry-after": "60" },
    })));

    await expect(loadRoadmap()).rejects.toThrow(
      `GitHub didn't return the roadmap issues; keeping the last roadmap page. open issues, page 1, anonymous authentication: HTTP ${status}, x-ratelimit-remaining=0, x-ratelimit-reset=1795986000, retry-after=60`,
    );
  });

  it("identifies token authentication but excludes credentials, response bodies and nonnumeric headers", async () => {
    const token = "ghp_" + "X".repeat(30);
    vi.stubEnv("GITHUB_TOKEN", token);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`Bad credentials: ${token}`, {
      status: 401,
      headers: { "x-ratelimit-reset": token, "retry-after": token },
    })));
    const failure = vi.fn();

    expect(await repoIssues("o/r", failure)).toBeNull();
    expect(failure).toHaveBeenCalledExactlyOnceWith("open issues, page 1, token authentication: HTTP 401");
  });

  it("reports network failures without exposing the raw exception", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private network diagnostic")));

    await expect(loadRoadmap()).rejects.toThrow(
      "keeping the last roadmap page. open issues, page 1, anonymous authentication: network request failed",
    );
  });

  it("distinguishes a timed-out request from a network failure", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")));

    await expect(loadRoadmap()).rejects.toThrow(
      "keeping the last roadmap page. open issues, page 1, anonymous authentication: request timed out after 4000ms",
    );
  });

  it.each([
    ["not JSON", "invalid JSON response"],
    [JSON.stringify({ message: "not an issue list" }), "expected an issue list"],
  ])("reports an invalid response (%s)", async (body, reason) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body)));
    const failure = vi.fn();

    expect(await repoIssues("o/r", failure)).toBeNull();
    expect(failure).toHaveBeenCalledExactlyOnceWith(`open issues, page 1, anonymous authentication: ${reason}`);
  });

  it.each([
    [new DOMException("private timeout diagnostic", "AbortError"), "response body timed out after 4000ms"],
    [new TypeError("private connection diagnostic"), "response body could not be read"],
  ])("distinguishes interrupted response bodies from invalid JSON (%s)", async (error, reason) => {
    const response = new Response();
    vi.spyOn(response, "json").mockRejectedValue(error);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const failure = vi.fn();

    expect(await repoIssues("o/r", failure)).toBeNull();
    expect(failure).toHaveBeenCalledExactlyOnceWith(`open issues, page 1, anonymous authentication: ${reason}`);
  });

  it("identifies a failed later page and discards the partial list", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json([{ number: 1 }], { headers: { link: '<https://api.github.com/x?page=2>; rel="next"' } }))
      .mockResolvedValueOnce(new Response(null, { status: 503 })));
    const failure = vi.fn();

    expect(await repoIssues("o/r", failure)).toBeNull();
    expect(failure).toHaveBeenCalledExactlyOnceWith("open issues, page 2, anonymous authentication: HTTP 503");
  });
});

describe("requests", () => {
  const raw = (number: number, over = {}) => ({
    number, title: `Issue ${number}`, body: null, state: "open", created_at: "2026-12-01T00:00:00Z", closed_at: null, labels: [{ name: "area: site" }],
    assignees: [], author_association: "NONE", user: { type: "User" }, ...over,
  });
  /** GitHub with this many pages of each list; the last answer of a list has no next page. */
  const github = (open: number, closed: number, rows: (state: string, page: number) => unknown[] = () => []) => {
    const mock = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const state = url.searchParams.get("state")!;
      const page = Number(url.searchParams.get("page"));
      const link = page < (state === "open" ? open : closed) ? '<https://api.github.com/x>; rel="next"' : "";
      return Response.json(rows(state, page), { headers: { link } });
    });
    vi.stubGlobal("fetch", mock);
    const asked = () => mock.mock.calls.map(([url]) => {
      const query = new URL(String(url)).searchParams;
      return `${query.get("state")} ${query.get("page")}`;
    });
    return asked;
  };

  it.each([
    [1, 9, ["open 1", "closed 1", "closed 2"], false],
    [1, 1, ["open 1", "closed 1"], false],
    [4, 9, ["open 1", "open 2", "open 3", "open 4", "closed 1"], false],
    [9, 9, ["open 1", "open 2", "open 3", "open 4", "closed 1"], true],
  ])("never sends more than five (%i open pages, %i closed)", async (open, closed, expected, moreOpen) => {
    const asked = github(open, closed);
    const found = await repoIssues("o/r");
    expect(asked()).toEqual(expected);
    expect(found).toMatchObject({ moreOpen, moreClosed: closed > 1 });
  });

  it("tells issues from pull requests, open or merged, and leaves bots and unmerged ones out", async () => {
    github(1, 1, (state) => state === "open"
      ? [
          raw(1, { author_association: "OWNER", assignees: [{}] }),
          raw(2, { pull_request: { merged_at: null }, body: "Closes #1" }),
          raw(3, { pull_request: { merged_at: null }, body: "Fixes #1", user: { type: "Bot" } }),
        ]
      : [
          raw(4, { state: "closed", state_reason: "completed", closed_at: "2026-12-02T00:00:00Z" }),
          raw(5, { state: "closed", pull_request: { merged_at: "2026-12-02T00:00:00Z" }, title: "Fix it (fixes #4)" }),
          raw(6, { state: "closed", pull_request: { merged_at: null }, body: "Fixes #4" }),
        ]);
    const found = await repoIssues("o/r");
    expect(found?.issues.map((i) => [i.number, i.byTeam, i.assigned, i.stateReason])).toEqual([[1, true, true, null], [4, false, false, "completed"]]);
    expect(found?.pulls).toEqual([{ number: 2, state: "open", closes: [1] }, { number: 5, state: "merged", closes: [4] }]);
  });

  it("counts an issue once when it moves between pages or closes meanwhile", async () => {
    github(2, 1, (state) => (state === "open" ? [raw(1)] : [raw(1, { state: "closed", state_reason: "completed", closed_at: "2026-12-02T00:00:00Z" })]));
    expect((await repoIssues("o/r"))?.issues.map((i) => i.state)).toEqual(["closed"]);
  });

  it("gives nothing when the closed issues fail, rather than half a roadmap", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json([raw(1)])).mockResolvedValueOnce(new Response(null, { status: 502 })));
    const failure = vi.fn();
    expect(await repoIssues("o/r", failure)).toBeNull();
    expect(failure).toHaveBeenCalledExactlyOnceWith("closed issues, page 1, anonymous authentication: HTTP 502");
  });
});

describe("which issues a pull request closes", () => {
  it.each([
    ["Closes #279. Closes #275. Closes #281.", [279, 275, 281]],
    ["fix #1, FIXED #2, fixes: #3, resolve #4, Resolved #5, resolves #6, close #7, closed #8", [1, 2, 3, 4, 5, 6, 7, 8]],
    ["Closes #1, #2", [1]],
    ["Fixes o/r#4 and closes other/repo#5", [4]],
    ["Fixes https://github.com/o/r/issues/6 and https://github.com/o/r/issues/7", [6]],
    ["Fixes https://github.com/other/repo/issues/8", []],
    ["Part of #253. Supersedes #211. See #9, prefix #3, hotfix-fixes #4", []],
    ["Closes #\n\n## How I tested it", []],
    ["<!-- Closes #1 --> `Closes #2`\n```\nCloses #3\n```\nCloses #4", [4]],
    ["Closes #5. Fixes #5.", [5]],
  ])("%j", (text, expected) => expect(closedByText(text, "o/r")).toEqual(expected));

  it("stops at ten, like GitHub", () => {
    expect(closedByText(Array.from({ length: 30 }, (_, i) => `Closes #${i + 1}`).join("\n"), "o/r")).toHaveLength(10);
  });
});

describe("roadmap availability", () => {
  it("shows the fallback in dev when the anonymous GitHub quota runs out", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    expect(await loadRoadmap()).toBeNull();
  });

  it("keeps the build fallback when GitHub is unavailable", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));

    expect(await loadRoadmap()).toBeNull();
  });

  it("asks once for pages that load together, and again later or after a failure", async () => {
    const mock = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", mock);
    expect((await Promise.allSettled([loadRoadmap(), loadRoadmap()])).map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(mock).toHaveBeenCalledTimes(1);
    mock.mockImplementation(async () => Response.json([]));
    await Promise.all([loadRoadmap(), loadRoadmap(), loadRoadmap()]);
    expect(mock).toHaveBeenCalledTimes(3);
    await loadRoadmap();
    expect(mock).toHaveBeenCalledTimes(5);
  });

  it("treats a successful empty list as an empty roadmap, not a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));

    expect(await loadRoadmap()).toEqual({ items: [], moreOpen: false, moreShipped: false });
  });
});
