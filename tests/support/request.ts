import { vi } from "vitest";

// A page reads the visitor's language from the request (src/lib/i18n/server.ts). Tests have no request: this is one from
// a visitor with no cookies whose browser asks for no language. A test that needs more mocks next/headers itself.
vi.mock("next/headers", () => ({ cookies: async () => new Map(), headers: async () => new Headers() }));
