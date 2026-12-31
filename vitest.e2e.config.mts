import { defineConfig } from "vitest/config";

// The tests in e2e/ drive the built site in Chrome: `npm run test:e2e`, see docs/development.md.
export default defineConfig({
  test: { include: ["e2e/**/*.test.ts"], testTimeout: 60_000, hookTimeout: 60_000 },
});
