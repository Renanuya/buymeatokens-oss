import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import {
  barcode, BARCODE_WIDTH, closingLine, countedOn, labelledPercent, lastCommits, sharedNote, type Receipt,
} from "@/lib/commit-receipt";

// The receipt as a picture: wide for link previews, tall for "Download image". Both say what the page says
// (receipt-paper.tsx) and are drawn without the site's CSS, like the other social images.

export const PREVIEW_SIZE = { width: 1200, height: 630 };
const DOWNLOAD_SIZE = { width: 1080, height: 1350 };

const INK = "#1c1c1e";
const LILAC = "#cdd2fb";
const MUTED = "#66666b";
const FAINT = "#b9b9bd";
const ADDRESS = "buymeatokens.com/receipt";

/** Each letter of the mono font is 0.6 of its size wide. */
const fit = (text: string, width: number, largest: number) => Math.min(largest, Math.floor(width / (text.length * 0.6)));

/** Long names get smaller, and the very longest lose their end. */
function repoText(repo: string, width: number) {
  const longest = Math.floor(width / (18 * 0.6));
  const text = repo.length > longest ? `${repo.slice(0, longest - 1)}…` : repo;
  return { text, fontSize: fit(text, width, 34) };
}

function Paper({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const count = Math.round(width / 30);
  const step = width / count;
  const tooth = 12;
  let path = `M0 ${tooth}`;
  for (let i = 0; i < count; i++) path += `L${(i + 0.5) * step} 0L${(i + 1) * step} ${tooth}`;
  path += `V${height - tooth}`;
  for (let i = count; i > 0; i--) path += `L${(i - 0.5) * step} ${height}L${(i - 1) * step} ${height - tooth}`;
  return (
    <div style={{ position: "relative", display: "flex", width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={`${path}Z`} fill="#ffffff" />
      </svg>
      {children}
    </div>
  );
}

function Rule({ length, down = false }: { length: number; down?: boolean }) {
  return (
    <svg width={down ? 4 : length} height={down ? length : 4} viewBox={down ? `0 0 4 ${length}` : `0 0 ${length} 4`}>
      <line x1={down ? 2 : 0} y1={down ? 0 : 2} x2={down ? 2 : length} y2={down ? length : 2} stroke={INK} strokeWidth="4" strokeDasharray="12 8" />
    </svg>
  );
}

function Line({ label, value, size, bold = false }: { label: string; value?: string; size: number; bold?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", fontSize: size, fontWeight: bold ? 700 : 500, lineHeight: 1.3 }}>
      <div style={{ display: "flex" }}>{label}</div>
      {value !== undefined && (
        <div style={{ display: "flex", flex: 1, height: 4, margin: `0 14px ${Math.round(size * 0.32)}px`, borderBottom: `4px dashed ${FAINT}` }} />
      )}
      {value !== undefined && <div style={{ display: "flex", fontWeight: 700 }}>{value}</div>}
    </div>
  );
}

function Barcode({ seed, width, height }: { seed: string; width: number; height: number }) {
  return (
    <svg width={width} height={height} viewBox={`0 0 ${BARCODE_WIDTH} ${height}`} preserveAspectRatio="none">
      <path d={barcode(seed).map((bar) => `M${bar.x} 0h${bar.width}v${height}h-${bar.width}z`).join("")} fill={INK} />
    </svg>
  );
}

/** At most `most` tools, then how many are left out, then the commits without a line. */
function Counts({ receipt, most, size }: { receipt: Receipt; most: number; size: number }) {
  const shown = receipt.tools.length > most ? receipt.tools.slice(0, most - 1) : receipt.tools;
  const left = receipt.tools.length - shown.length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: Math.round(size * 0.3) }}>
      {shown.map((tool) => <Line key={tool.name} label={tool.name} value={String(tool.commits)} size={size} />)}
      {left > 0 && <Line label={`and ${left} more tools`} size={size} />}
      <Line label="No AI line" value={String(receipt.total - receipt.labelled)} size={size} />
    </div>
  );
}

async function draw(content: ReactNode, size: { width: number; height: number }, headers: Record<string, string>) {
  const font = (weight: 500 | 700) => readFile(join(process.cwd(), "assets/fonts", `jetbrains-mono-latin-${weight}-normal.woff`));
  const [medium, bold] = await Promise.all([font(500), font(700)]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
          background: LILAC, color: INK, fontFamily: "JetBrains Mono", fontWeight: 500,
        }}
      >
        {content}
      </div>
    ),
    {
      ...size,
      headers,
      fonts: [
        { name: "JetBrains Mono", data: medium, weight: 500, style: "normal" },
        { name: "JetBrains Mono", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}

/** As long as the count itself is kept, so a busy link doesn't draw the picture again for everyone. */
const HOUR = "public, max-age=3600, s-maxage=3600";

/** For link previews. Without a receipt it is the blank one of /receipt, which asks the question instead. */
export function previewImage(receipt: Receipt | null, caching = HOUR) {
  const column = 460;
  const name = receipt && repoText(receipt.repo, column);
  const title = <div style={{ display: "flex", fontSize: 50, fontWeight: 700, letterSpacing: "-2px" }}>Commit receipt</div>;
  const left = { display: "flex", flexDirection: "column", justifyContent: "space-between", width: column } as const;
  return draw(
    <Paper width={1100} height={550}>
      <div style={{ display: "flex", justifyContent: "space-between", width: "100%", padding: "52px 56px" }}>
        {receipt && name ? (
          <div style={left}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {title}
              <div style={{ display: "flex", marginTop: 8, fontSize: name.fontSize, color: MUTED }}>{name.text}</div>
            </div>
            <div style={{ display: "flex", fontSize: 220, fontWeight: 700, letterSpacing: "-12px", lineHeight: 0.9 }}>{receipt.labelled}</div>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 30, lineHeight: 1.35 }}>
              <div style={{ display: "flex" }}>{lastCommits(receipt)}</div>
              <div style={{ display: "flex" }}>{`${receipt.labelled === 1 ? "has" : "have"} an AI co-author line`}</div>
            </div>
          </div>
        ) : (
          <div style={left}>
            {title}
            <div style={{ display: "flex", flexDirection: "column", fontSize: 40, fontWeight: 700, lineHeight: 1.35 }}>
              {/* Lines by hand: it would break inside "co-author". */}
              {["How many of your", "last 60 commits", "name an AI", "co-author?"].map((line) => <div key={line} style={{ display: "flex" }}>{line}</div>)}
            </div>
            <div style={{ display: "flex", fontSize: 28, color: MUTED }}>Free, no sign-in</div>
          </div>
        )}
        <Rule length={446} down />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 440 }}>
          {receipt ? (
            <Counts receipt={receipt} most={4} size={30} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Line label="Your repo" value="?" size={34} />
              <Line label="Last commits" value="60" size={34} />
              <Line label="AI co-authors" value="?" size={34} />
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Rule length={440} />
            {receipt && <Line label="Labelled" value={`${labelledPercent(receipt)}%`} size={40} bold />}
            <Barcode seed={receipt?.repo ?? ADDRESS} width={440} height={44} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 22, lineHeight: 1.35, color: MUTED }}>
              {receipt && <div style={{ display: "flex" }}>{`Counted ${countedOn(receipt)}`}</div>}
              <div style={{ display: "flex" }}>{ADDRESS}</div>
            </div>
          </div>
        </div>
      </div>
    </Paper>,
    PREVIEW_SIZE,
    { "Cache-Control": caching },
  );
}

/** For "Download image": the size that fills a phone's feed. */
export function downloadImage(receipt: Receipt) {
  const width = 780;
  const name = repoText(receipt.repo, width);
  const note = sharedNote(receipt);
  return draw(
    <Paper width={920} height={1250}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", width: "100%", padding: "64px 70px 52px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, letterSpacing: "-3px" }}>Commit receipt</div>
          <div style={{ display: "flex", marginTop: 8, fontSize: name.fontSize, color: MUTED }}>{name.text}</div>
        </div>
        <Rule length={width} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width }}>
          <div style={{ display: "flex", fontSize: 230, fontWeight: 700, letterSpacing: "-12px", lineHeight: 0.9 }}>{receipt.labelled}</div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 32, lineHeight: 1.4 }}>
            <div style={{ display: "flex" }}>{lastCommits(receipt)}</div>
            <div style={{ display: "flex" }}>{receipt.labelled === 1 ? "has" : "have"} an AI</div>
            <div style={{ display: "flex" }}>co-author line</div>
          </div>
        </div>
        <Rule length={width} />
        <div style={{ display: "flex", flexDirection: "column", width }}>
          <Counts receipt={receipt} most={5} size={36} />
          {note && <div style={{ display: "flex", marginTop: 14, fontSize: 24, color: MUTED }}>{note}</div>}
        </div>
        <Rule length={width} />
        <div style={{ display: "flex", flexDirection: "column", width }}>
          <Line label="Labelled" value={`${labelledPercent(receipt)}%`} size={48} bold />
        </div>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{closingLine(receipt)}</div>
        <Barcode seed={receipt.repo} width={width} height={90} />
        <div style={{ display: "flex", justifyContent: "space-between", width, fontSize: 25, color: MUTED }}>
          <div style={{ display: "flex" }}>{`Counted ${countedOn(receipt)}`}</div>
          <div style={{ display: "flex" }}>{ADDRESS}</div>
        </div>
      </div>
    </Paper>,
    DOWNLOAD_SIZE,
    {
      "Cache-Control": HOUR,
      "Content-Disposition": `attachment; filename="commit-receipt-${receipt.repo.replace(/[^\w.-]+/g, "-")}.png"`,
      "X-Robots-Tag": "noindex",
    },
  );
}
