import { NextResponse, type NextRequest } from "next/server";
import { CSP_HEADER, FRAME_POLICY, scriptPolicy } from "@/lib/csp";
import { DEFAULT_LANGUAGE, homePath, LANGUAGE_COOKIE, pickLanguage } from "@/lib/i18n/languages";

/**
 * Gives every page that is rendered per request a policy with a fresh nonce. Next.js reads the nonce from the request
 * header and puts it on its own scripts. It also sends a visitor of the homepage to the one in their language. Nothing else
 * happens here, and it runs only for the paths below.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") return homepage(request);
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

/** The homepage is prerendered once per language, so "/" can't pick one itself. It stays the English one. */
function homepage(request: NextRequest) {
  const language = pickLanguage(request.cookies.get(LANGUAGE_COOKIE)?.value, request.headers.get("accept-language"));
  if (language === DEFAULT_LANGUAGE) return NextResponse.next();
  const address = request.nextUrl.clone(); // keeps the query, such as ?ref=
  address.pathname = homePath(language);
  const response = NextResponse.redirect(address, 307);
  response.headers.set("Cache-Control", "private, no-store"); // it differs per visitor
  return response;
}

// Next.js reads this at build time, so it has to be written out. Prefetches and server actions (such as starting a
// checkout) don't answer with a page and skip the proxy. tests/csp.test.ts checks the paths against the real pages.
export const config = {
  matcher: [
    // Prefetches included: the page a link loads ahead is the one it opens.
    { source: "/", missing: [{ type: "header", key: "next-action" }] },
    {
      source: "/:area(admin|alerts|dashboard|discord|onboarding)/:path*",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
    // /login, /apply and creator pages: one part, no dot, and not one of the prerendered pages.
    {
      source: "/:page((?!(?:about|api|ataturk|blog|de|directory|es|fr|leaderboard|opengraph-image|privacy|pt|roadmap|terms|tr|twitter-image)$)[^/._]+)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
    {
      source: "/:username/thanks",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "next-action" }],
    },
  ],
};
