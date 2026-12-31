import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { CoinMark, PREVIEW_PADDING, PreviewLogo } from "@/components/coin-mark";
import { PALETTE } from "@/lib/palette";
import { AVATAR_CACHE, avatarPng, isUploadedAvatar } from "@/lib/avatars";
import { appUrl } from "@/lib/config";
import { cardLines, cardName, cardStats } from "@/lib/creator-card";
import { getStats, goalReached } from "@/lib/donations";
import { initials } from "@/lib/format";
import { pageMode } from "@/lib/page-mode";
import { getPublicCreator } from "@/lib/page-creator";

// A creator's own link preview (X, LinkedIn, Discord, Slack, iMessage...): their avatar, name and project, the goal or
// the totals, and the button. The CDN keeps each card for an hour, so new support shows up without a render per crawl.
// A card with an uploaded photo is kept only as long as the photo itself.

export const alt = "A creator page on buymeatokens";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The avatar's pixels: a little under twice the 160 it is drawn at. */
const AVATAR_PIXELS = 296;

const {
  "accent-text": ACCENT, action: ACTION, "on-action": ON_ACTION, ink: INK, paper: PAPER, lilac: LILAC, "lilac-soft": LILAC_SOFT, iris: IRIS, muted: MUTED,
} = PALETTE.light;

/** The GitHub avatar as a data URL, or null (then the card shows initials). Only GitHub's avatar host is fetched. */
async function githubAvatar(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const src = new URL(url);
    if (src.protocol !== "https:" || !src.hostname.endsWith(".githubusercontent.com")) return null;
    src.searchParams.set("s", String(AVATAR_PIXELS));
    const res = await fetch(src, { signal: AbortSignal.timeout(3000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0];
    if (!res.ok || !/^image\/(png|jpeg|gif)$/.test(type)) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    return bytes.length <= 2_000_000 ? `data:${type};base64,${bytes.toString("base64")}` : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const creator = await getPublicCreator((await params).username);
  if (!creator?.username) notFound();

  const mode = pageMode(creator);
  const hasGoal = creator.goalUnits !== null && creator.goalStartedAt !== null;
  const uploaded = isUploadedAvatar(creator.id, creator.avatarUrl);
  const font = (name: string) => readFile(join(process.cwd(), "src/assets/fonts", name));
  const [stats, reached, avatar, bold, semibold, boldExt, semiboldExt] = await Promise.all([
    getStats(creator.id, mode),
    goalReached(creator),
    uploaded ? avatarPng(creator.id, AVATAR_PIXELS) : githubAvatar(creator.avatarUrl),
    font("inter-tight-latin-700-normal.woff"),
    font("inter-tight-latin-600-normal.woff"),
    font("inter-tight-latin-ext-700-normal.woff"),
    font("inter-tight-latin-ext-600-normal.woff"),
  ]);

  const displayName = creator.displayName || creator.username;
  const name = cardName(displayName);
  const lines = cardLines({ projectName: creator.projectName, bio: creator.bio });
  const bottom = cardStats({
    units: stats.units,
    supporters: stats.supporters,
    hidden: creator.hideNumbers,
    goal: hasGoal ? { units: creator.goalUnits!, reached } : null,
    test: mode === "test",
  });
  const address = `${new URL(appUrl()).host}/${creator.username}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: PREVIEW_PADDING,
          // Accented letters (ş, ğ, é, ø...) come from the Latin Extended subset, registered as its own family.
          fontFamily: "'Inter Tight', 'Inter Tight Ext'",
          color: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <PreviewLogo />
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: ACCENT }}>{address}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          {/* The page's 128px avatar with its 20px corners, a quarter larger. */}
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={160} height={160} alt="" style={{ borderRadius: 25, objectFit: "cover" }} />
          ) : (
            <div
              style={{
                width: 160,
                height: 160,
                borderRadius: 25,
                background: LILAC,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 56,
                fontWeight: 700,
                letterSpacing: "-0.035em",
              }}
            >
              {initials(displayName)}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", fontSize: name.size, fontWeight: 700, letterSpacing: `${-name.size * 0.045}px`, lineHeight: 1.05 }}>
              {name.text}
            </div>
            {lines.map((line, i) => (
              <div
                key={line}
                style={{
                  display: "flex",
                  marginTop: i === 0 ? 14 : 6,
                  fontSize: i === 0 && lines.length > 1 ? 32 : 28,
                  fontWeight: 600,
                  color: i === 0 && lines.length > 1 ? INK : MUTED,
                  lineHeight: 1.25,
                  // A word longer than the line goes on to the next one instead of off the picture.
                  wordBreak: "break-word",
                }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: bottom.kind === "first" ? MUTED : INK }}>
              {bottom.label}
            </div>
            {bottom.kind === "goal" && (
              <div style={{ display: "flex", marginTop: 16, width: 560, height: 16, borderRadius: 8, background: LILAC_SOFT }}>
                <div style={{ display: "flex", width: `${reached > 0 ? Math.max(bottom.percent, 3) : 0}%`, height: 16, borderRadius: 8, background: IRIS }} />
              </div>
            )}
          </div>
          {/* The website button (public/widget.js) at twice its size. */}
          <div style={{ display: "flex", alignItems: "center", height: 96, padding: "0 48px 0 24px", borderRadius: 48, background: ACTION, gap: 16 }}>
            <CoinMark size={48} />
            <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: ON_ACTION }}>Buy me AI tokens</div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      headers: { "Cache-Control": uploaded ? AVATAR_CACHE : "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" },
      fonts: [
        { name: "Inter Tight", data: bold, weight: 700, style: "normal" },
        { name: "Inter Tight", data: semibold, weight: 600, style: "normal" },
        { name: "Inter Tight Ext", data: boldExt, weight: 700, style: "normal" },
        { name: "Inter Tight Ext", data: semiboldExt, weight: 600, style: "normal" },
      ],
    },
  );
}
