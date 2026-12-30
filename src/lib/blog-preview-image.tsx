import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PREVIEW_PADDING, PreviewLogo } from "@/components/coin-mark";
import { PALETTE } from "@/lib/palette";

// Link preview for a post on the blog: its title on the site's paper background. For our posts and creators' articles.

export const BLOG_PREVIEW_SIZE = { width: 1200, height: 630 };

const { "accent-text": ACCENT, ink: INK, paper: PAPER, "lilac-soft": LILAC_SOFT, muted: MUTED } = PALETTE.light;

/** `label` is the pill in the corner, `line` the small text under the title. */
export async function blogPreviewImage({ title, label, line }: { title: string; label: string; line: string }) {
  const fontSize = title.length > 70 ? 62 : title.length > 48 ? 72 : 84;
  const [bold, semibold] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/fonts/inter-tight-latin-700-normal.woff")),
    readFile(join(process.cwd(), "src/assets/fonts/inter-tight-latin-600-normal.woff")),
  ]);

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
          fontFamily: "Inter Tight",
          color: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <PreviewLogo />
            <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.035em", color: MUTED }}>/ blog</div>
          </div>
          {/* <Pill> at twice its size. */}
          <div style={{ display: "flex", borderRadius: 999, background: LILAC_SOFT, padding: "4px 16px", fontSize: 22, fontWeight: 600, color: ACCENT }}>
            {label}
          </div>
        </div>

        <div style={{ display: "flex", fontSize, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1.02, maxWidth: 1040, textWrap: "balance" }}>
          {title}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28, fontWeight: 600 }}>
          <div style={{ color: MUTED }}>{line}</div>
          <div style={{ display: "flex", color: ACCENT }}>buymeatokens.com/blog</div>
        </div>
      </div>
    ),
    {
      ...BLOG_PREVIEW_SIZE,
      fonts: [
        { name: "Inter Tight", data: bold, weight: 700, style: "normal" },
        { name: "Inter Tight", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
