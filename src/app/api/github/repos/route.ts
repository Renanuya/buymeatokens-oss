import { hasAccess } from "@/lib/access";
import { searchProjectRepos } from "@/lib/github";
import { getCurrentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user) return Response.json({ repos: [], error: "Please sign in again to search your repos." }, { status: 401, headers });
  if (!hasAccess(user)) return Response.json({ repos: [], error: "Please complete your application first." }, { status: 403, headers });
  const query = new URL(request.url).searchParams.get("q") ?? "";
  if (query.length > 80) return Response.json({ repos: [], error: "Keep your search to 80 characters or fewer." }, { status: 400, headers });
  if (!user.login) return Response.json({ repos: [] }, { headers });
  const result = await searchProjectRepos(user.login, query);
  return Response.json(result, { status: result.error ? 502 : 200, headers });
}
