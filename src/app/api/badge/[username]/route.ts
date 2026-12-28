import { TEST_MARK, goalBadge, renderBadge, supportersBadge } from "@/lib/badge";
import { parseBadgeStyle, parseBadgeTheme } from "@/lib/badge-options";
import { getStats, goalReached } from "@/lib/donations";
import { formatTokens } from "@/lib/format";
import { pageMode } from "@/lib/page-mode";
import { getPublicCreator } from "@/lib/page-creator";

/**
 * README badge. `?style=flat` gives a 20px shields-style badge that always shows the count ("0M tokens" before
 * the first support), and `?style=pill` a medium pill; `?style=goal` progress
 * toward the funding goal, and `?style=supporters` the supporter count (the button when the creator hides it); the default is a larger button. `?theme=light|iris|lilac|paper|slate|mist`
 * picks the colours (default dark).
 */
export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username.replace(/\.svg$/i, "");
  const search = new URL(req.url).searchParams;
  const style = parseBadgeStyle(search.get("style"));
  const theme = parseBadgeTheme(search.get("theme"));
  const creator = await getPublicCreator(username);
  const mode = creator ? pageMode(creator) : "live";
  const test = mode === "test";
  const stats = creator?.username ? await getStats(creator.id, mode) : null;
  const count = stats && stats.units > 0 ? `${test ? TEST_MARK : ""}${formatTokens(stats.units)} tokens` : null;

  let svg: string;
  if (style === "goal") {
    const goal = creator && creator.goalStartedAt !== null ? (creator.goalUnits ?? 0) : 0;
    svg = goalBadge(creator ? await goalReached(creator) : 0, goal, theme, count, test);
  } else if (style === "supporters" && !creator?.hideSupporterCount) {
    svg = supportersBadge(stats?.supporters ?? 0, theme, test);
  } else {
    // A supporters badge already in a README shows the regular button once its creator hides the count.
    svg = renderBadge(count, style === "supporters" ? "button" : style, theme, test);
  }

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}
