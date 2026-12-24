import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
vi.mock("../src/lib/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("../src/app/actions/auth", () => ({ logout: vi.fn() }));
vi.mock("../src/lib/applications", () => ({
  PAYOUT_OPTIONS: [],
  claimGuestApplication: async () => null,
  getApplicationForUser: async () => ({ status: "pending", projectName: "Fuel", projectUrl: "https://example.com", description: "", email: "me@example.com" }),
}));

import ApplyPage from "../src/app/apply/page";

beforeEach(() => vi.stubEnv("GATED_SIGNUPS", "true"));
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["The Octocat", "Thanks, The Octocat. We review"],
  ["Ada Lovelace", "Thanks, Ada. We review"],
  ["", "Thanks. We review"],
])("thanks %j by a name that reads right", async (displayName, text) => {
  mocks.getCurrentUser.mockResolvedValue({ id: "u", displayName, login: "me", authId: "github:1", username: null, accessStatus: "none" });
  expect(renderToStaticMarkup(await ApplyPage({ searchParams: Promise.resolve({}) }))).toContain(text);
});
