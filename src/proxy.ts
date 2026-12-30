import { NextResponse, type NextRequest } from "next/server";
import { CSP_HEADER, scriptPolicy } from "@/lib/csp";

/**
 * Gives every page that is rendered per request a policy with a fresh nonce. Next.js reads the nonce from the request
 * header and puts it on its own scripts. Nothing else happens here, and it runs only for the paths below.
 */
export function proxy(request: NextRequest) {
  const policy = scriptPolicy(btoa(crypto.randomUUID()));
  const headers = new Headers(request.headers);
  // Next.js looks at the enforced header first, so one a visitor sends must not take the nonce's place.
  headers.delete("Content-Security-Policy");
  headers.set(CSP_HEADER, policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(CSP_HEADER, policy);
  return response;
}

// Next.js reads this at build time, so it has to be written out. Prefetches and server actions (such as starting a
// checkout) don't answer with a page and skip the proxy. tests/csp.test.ts checks the paths against the real pages.
export const config = {
  matcher: [
    {
      source: "/:area(admin|alerts|dashboard|discord|onboarding)/:path*",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
    // /login, /apply and creator pages: one part, no dot, and not one of the prerendered pages.
    {
      source: "/:page((?!(?:about|api|ataturk|blog|directory|leaderboard|opengraph-image|privacy|roadmap|terms|twitter-image)$)[^/._]+)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
    {
      source: "/:username/thanks",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
  ],
};
