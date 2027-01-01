// Counts visits to our own pages with Vercel Web Analytics, so we can see where people come from and where they stop
// before signing up. It sets no cookies. Creator pages, the dashboard, admin and private links are never sent: only a
// path whose first part is on this list is. The two-letter ones are the homepage in other languages. Query strings are
// cut, because they can carry return paths and tokens.
// The Privacy Policy describes exactly this (content/legal/en/privacy.md, sections 2 and 3); change both together.

const COUNTED_PATH =
  /^\/(?:$|(?:about|apply|blog|directory|faq|leaderboard|login|onboarding|privacy|roadmap|terms)(?:\/|$)|(?:de|es|fr|pt|tr)$)/;

/** Vercel serves this file itself, only on a deployment, so other hosts don't ask for it. */
export const SITE_VISITS_SRC = "/_vercel/insights/script.js";

export const countsSiteVisits = process.env.VERCEL_ENV === "production";

/** The inline script for <head>. It must run before SITE_VISITS_SRC, which reads the queue it fills. */
export const SITE_VISITS_SCRIPT = `window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};window.va("beforeSend",function(e){try{var u=new URL(e.url);if(!${COUNTED_PATH}.test(u.pathname))return null;return Object.assign({},e,{url:u.origin+u.pathname})}catch(x){return null}});`;
