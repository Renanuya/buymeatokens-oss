"use client";

import { useEffect } from "react";
import { SIGNUP_SOURCE_PARAM, signupSourceFrom } from "@/lib/signup-source";

/** Adds where this visit came from to the sign-in link at the moment it is pressed. See src/lib/signup-source.ts. */
export function SignupSource() {
  useEffect(() => {
    function tag(event: Event) {
      const link = (event.target as Element | null)?.closest?.('a[href^="/api/auth/github"]');
      if (!(link instanceof HTMLAnchorElement)) return;
      try {
        const landing = performance.getEntriesByType("navigation")[0]?.name || window.location.href;
        const url = new URL(link.href);
        url.searchParams.set(
          SIGNUP_SOURCE_PARAM,
          signupSourceFrom({ landingUrl: landing, referrer: document.referrer, ownHost: window.location.hostname }),
        );
        link.href = url.pathname + url.search;
      } catch {
        // Counting never gets in the way of signing in.
      }
    }
    // Capture, so the address is set before the link is followed. auxclick covers "open in a new tab".
    document.addEventListener("click", tag, true);
    document.addEventListener("auxclick", tag, true);
    return () => {
      document.removeEventListener("click", tag, true);
      document.removeEventListener("auxclick", tag, true);
    };
  }, []);
  return null;
}
