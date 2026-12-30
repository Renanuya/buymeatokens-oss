// Which scripts may run on our pages, and where a page may connect or send a form. For now it only reports
// (Content-Security-Policy-Report-Only): browsers block nothing. Why there are two policies: docs/adr/0005-script-policy.md.
//
// - Pages rendered per request get a nonce from src/proxy.ts: a script written into the page runs only with that nonce,
//   or when its hash is listed here.
// - Prerendered pages are stored once for everyone, so they can't carry a nonce. next.config.ts gives them the same
//   policy with inline scripts allowed.

import { createHash } from "node:crypto";
import { INTRO_SCRIPT } from "./intro";
import { SIGNED_IN_SCRIPT } from "./signed-in-hint";
import { SITE_VISITS_SCRIPT } from "./site-visits";
import { THEME_SCRIPT } from "./theme";

export const CSP_HEADER = "Content-Security-Policy-Report-Only";
/** The policy browsers do enforce: only this site may show its pages in a frame, so nobody can lay their own buttons over ours. */
export const FRAME_POLICY = "frame-ancestors 'self'";
export const CSP_REPORT_PATH = "/api/csp-report";

/** Lets animations hide content before it reveals, only when JavaScript is running. */
export const JS_FLAG_SCRIPT = "document.documentElement.classList.add('js')";

/** Every inline script in the root layout's <head>. The layout is shared with prerendered pages, so they go by hash. */
export const HEAD_SCRIPTS = [THEME_SCRIPT, JS_FLAG_SCRIPT, SIGNED_IN_SCRIPT, INTRO_SCRIPT, SITE_VISITS_SCRIPT];

const hash = (script: string) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`;
const HEAD_HASHES = HEAD_SCRIPTS.map(hash).join(" ");

/** Where a form of ours may lead without JavaScript: browsers check the address a form is redirected to as well. */
const FORM_TARGETS = "https://github.com https://checkout.stripe.com https://www.paypal.com";

/** The policy for a page with this nonce, or without one for a prerendered page. */
export function scriptPolicy(nonce?: string): string {
  // React's development build uses eval for error details. Production doesn't.
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    `script-src 'self' ${nonce ? `'nonce-${nonce}' ${HEAD_HASHES}` : "'unsafe-inline'"}${dev}`,
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${FORM_TARGETS}`,
    "connect-src 'self'",
    `report-uri ${CSP_REPORT_PATH}`,
  ].join("; ");
}
