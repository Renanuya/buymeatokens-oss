import { query } from "@/lib/db";
import { logError } from "@/lib/redact";

function respond(data: { exists: boolean } | { error: string }, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** The bearer token identifies the GitHub account. The caller cannot supply a different account ID. */
export async function POST(req: Request) {
  const authorization = req.headers.get("authorization") ?? "";
  if (authorization.length > 256 || !/^Bearer [A-Za-z0-9_]+$/i.test(authorization)) {
    return respond({ error: "GitHub authentication required" }, 401);
  }

  try {
    const github = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: authorization,
        Accept: "application/vnd.github+json",
        "User-Agent": "buymeatokens",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (github.status === 401) return respond({ error: "GitHub authentication required" }, 401);
    if (!github.ok) throw new Error(`GitHub identity check returned HTTP ${github.status}`);

    const identity = (await github.json()) as { id?: unknown };
    const id = identity.id;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) {
      throw new Error("GitHub identity check returned an invalid user ID");
    }

    const result = await query("SELECT 1 FROM users WHERE auth_id = ? LIMIT 1", [`github:${id}`]);
    return respond({ exists: result.rows.length > 0 });
  } catch (error) {
    logError("[Discord creator account]", error);
    return respond({ error: "Account verification temporarily unavailable" }, 503);
  }
}
