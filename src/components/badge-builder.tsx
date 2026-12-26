"use client";

import { useState } from "react";
import { README_ACCESS_NOTE, ReadmeAddButton, ReadmeBadgeMessage } from "@/components/readme-quick-add";
import { ReadmePreview, type ReadmeMode } from "@/components/readme-preview";
import { SponsorButtonLine } from "@/components/sponsor-button-line";
import { useReadmeCheck } from "@/components/use-readme-check";
import { Segmented } from "@/components/ui/segmented";
import { SwatchPicker } from "@/components/ui/swatch-picker";
import { BADGE_BACKGROUNDS, badgeMarkdown, badgeQuery, type BadgeStyle, type BadgeTheme } from "@/lib/badge-options";
import type { ReadmeBadgeNotice } from "@/lib/readme-badge";
import { noticeFor } from "@/lib/readme-check";

const STYLES: { key: BadgeStyle; label: string }[] = [
  { key: "button", label: "Button" },
  { key: "pill", label: "Pill" },
  { key: "flat", label: "Compact" },
  { key: "goal", label: "Goal" },
  { key: "supporters", label: "Supporters" },
];

const THEMES: { key: BadgeTheme; label: string; ring?: string }[] = [
  { key: "dark", label: "Dark", ring: "dark-theme:ring-1 dark-theme:ring-inset dark-theme:ring-field-edge" },
  { key: "light", label: "Light", ring: "ring-1 ring-inset ring-ink/15" },
  { key: "iris", label: "Iris" },
  { key: "lilac", label: "Lilac" },
  { key: "paper", label: "Paper", ring: "ring-1 ring-inset ring-ink/15" },
  { key: "slate", label: "Slate" },
  { key: "mist", label: "Mist", ring: "ring-1 ring-inset ring-iris/25" },
];

/**
 * Pick a README badge: shape and colours, previewed on a light or a dark README (GitHub's dark background), then
 * copy its Markdown or add it to the project's README. Button and supporters show the live count; goal shows progress
 * toward the funding goal.
 */
export function BadgeBuilder({
  username,
  base,
  hasGoal,
  repo = null,
  back,
  notice = null,
  className = "",
}: {
  username: string;
  base: string;
  /** Whether the creator has a token goal. Without one the goal badge shows the button, so the builder says so. */
  hasGoal: boolean;
  /** The creator's GitHub project ("owner/name"): with `back`, the builder offers to add the badge to its README. */
  repo?: string | null;
  /** The page to come back to after GitHub. */
  back?: "/onboarding/done" | "/dashboard";
  /** How the last "Add to README" went. */
  notice?: ReadmeBadgeNotice | null;
  /** `flex flex-col` lets the preview area grow to fill a taller card. */
  className?: string;
}) {
  const [style, setStyle] = useState<BadgeStyle>("button");
  const [theme, setTheme] = useState<BadgeTheme>("dark");
  const [readme, setReadme] = useState<ReadmeMode>("light");
  const [check] = useReadmeCheck(repo, notice);
  const answer = repo ? noticeFor(check, repo) : notice;
  const query = badgeQuery(style, theme);
  const src = `/api/badge/${username}${query}`;
  const markdown = badgeMarkdown({ base, username, style, theme });

  return (
    <div className={className}>
      <div className="@container flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Badge shape" value={style} options={STYLES} onChange={setStyle} />
        <SwatchPicker label="Badge colours" value={theme} options={THEMES} colors={BADGE_BACKGROUNDS} onChange={setTheme} />
      </div>

      <ReadmePreview
        readme={readme}
        onReadme={setReadme}
        copyValue={markdown}
        copyLabel="Copy Markdown"
        badgeStyle={style === "flat" || style === "pill" ? "compact" : "button"}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={src} src={src} alt="Your badge" className="rise-in h-auto max-w-full" />
      </ReadmePreview>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 basis-60 text-xs leading-relaxed text-muted">
          {style === "goal" && !hasGoal ? (
            "No token goal yet, so this badge shows the button. Set a goal on your Overview and it shows your progress."
          ) : repo && back ? (
            <>
              Add it to the README in <span className="font-semibold text-ink">{repo}</span> or copy the Markdown. The count
              updates by itself.
            </>
          ) : (
            "Copy the Markdown into your README. The count updates by itself."
          )}
          {repo && back && <span className="block">{README_ACCESS_NOTE}</span>}
        </p>
        {/* GitHub asks for access, then the badge you picked here goes into the README (or a pull request). */}
        {repo && back && <ReadmeAddButton style={style} theme={theme} back={back} repo={repo} />}
      </div>
      {answer && <ReadmeBadgeMessage notice={answer} />}
      <SponsorButtonLine pageUrl={`${base}/${username}`} repo={repo} />
    </div>
  );
}
