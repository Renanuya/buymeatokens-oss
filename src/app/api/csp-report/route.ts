import { isLikelyBot } from "@/lib/page-visits";
import { CSP_REPORT_TAG, recordOpsEvent } from "@/lib/ops";

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

const RULES = ["script-src", "script-src-elem", "script-src-attr", "object-src", "base-uri", "form-action", "connect-src"];
/** First parts of our own addresses. Anything else is a creator page and is not named. */
const AREAS = ["about", "admin", "alerts", "apply", "ataturk", "blog", "dashboard", "directory", "discord", "faq", "leaderboard", "login", "onboarding", "privacy", "roadmap", "terms"];

function page(address: unknown): string {
  try {
    const first = new URL(String(address)).pathname.split("/")[1];
    return first === "" ? "/" : AREAS.includes(first) ? `/${first}` : "/[username]";
  } catch {
    return "unknown";
  }
}

/** What was stopped: "inline", "eval" or "data" as browsers name it, or only the host of an address. */
function blocked(address: unknown): { kind: string; host: string } {
  const text = String(address);
  if (["inline", "eval", "wasm-eval", "data", "blob"].includes(text)) return { kind: text, host: text };
  try {
    return { kind: "address", host: new URL(text).host.slice(0, 100) };
  } catch {
    return { kind: "other", host: "other" };
  }
}

/**
 * Browsers post here when a page does something the policy in src/lib/csp.ts doesn't allow. Kept: the rule, the kind of
 * page and the host. Never the page's address, which can hold a username or a stream alert token. Anyone can post here,
 * so what makes a new row is chosen from fixed lists. The answer is always 204.
 */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return done();
  if (isLikelyBot(req.headers.get("user-agent") ?? "")) return done();

  let report: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 16_384) return done();
    report = JSON.parse(text)["csp-report"];
  } catch {
    return done();
  }
  if (!report || typeof report !== "object") return done();

  const rule = String(report["effective-directive"] ?? report["violated-directive"]).split(" ")[0];
  if (!RULES.includes(rule)) return done();
  // Browser extensions add their own scripts to pages. That isn't ours to fix.
  if ([report["source-file"], report["blocked-uri"]].some((from) => /^[a-z-]+-extension\b/.test(String(from)))) return done();

  const { kind, host } = blocked(report["blocked-uri"]);
  await recordOpsEvent(`${CSP_REPORT_TAG} ${rule}, ${kind}, on ${page(report["document-uri"])}`, [host]);
  return done();
}
