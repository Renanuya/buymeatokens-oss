import { NextResponse, type NextRequest } from "next/server";
import { CSP_HEADER, FRAME_POLICY, scriptPolicy } from "@/lib/csp";

/**
 * Gives every page that is rendered per request a policy with a fresh nonce. Next.js reads the nonce from the request
 * header and puts it on its own scripts. Nothing else happens here, and it runs only for the paths below.
 */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = scriptPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy); // also replaces one a visitor sends
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(CSP_HEADER, policy);
  // Vercel hands the answer's enforced policy to Next.js in place of the one above, and Next.js looks for the nonce only
  // there (vercel/next.js#102630). So it carries the nonce too, in a directive browsers don't know and skip. Once the
  // script policy is enforced, both are one header and this goes away.
  response.headers.set("Content-Security-Policy", `${FRAME_POLICY}; script-src-trial 'nonce-${nonce}'`);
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
