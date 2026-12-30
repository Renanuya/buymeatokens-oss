"use client";

import { useId, useState } from "react";
import { README_ACCESS_NOTE, ReadmeAddButton, ReadmeBadgeMessage } from "@/components/readme-quick-add";
import { ReadmePreview, type ReadmeMode } from "@/components/readme-preview";
import { useReadmeCheck } from "@/components/use-readme-check";
import { Select } from "@/components/ui/select";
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

/** The colours of a badge and of the website button. The hairlines are for the ones that would vanish into the card. */
export const BADGE_THEMES: { key: BadgeTheme; label: string; ring?: string }[] = [
  { key: "dark", label: "Dark", ring: "dark-theme:ring-1 dark-theme:ring-inset dark-theme:ring-field-edge" },
  { key: "light", label: "Light", ring: "ring-1 ring-inset ring-line" },
  { key: "iris", label: "Iris" },
  { key: "lilac", label: "Lilac" },
  { key: "paper", label: "Paper", ring: "ring-1 ring-inset ring-line" },
  { key: "slate", label: "Slate" },
  { key: "mist", label: "Mist", ring: "ring-1 ring-inset ring-line" },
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
  numbersHidden = false,
  repo = null,
  back,
  notice = null,
  className = "",
}: {
  username: string;
  base: string;
  /** Whether the creator has a token goal. Without one the goal badge shows the button, so the builder says so. */
  hasGoal: boolean;
  /** Whether the creator hides their support numbers. Then no badge shows one, so the builder says so. */
  numbersHidden?: boolean;
  /** The creator's GitHub project ("owner/name"): with `back`, the builder offers to add the badge to its README. */
  repo?: string | null;
  /** The page to come back to after GitHub. */
  back?: "/onboarding/done" | "/dashboard";
  /** How the last "Add to README" went. */
  notice?: ReadmeBadgeNotice | null;
  /** `flex flex-col` lets the preview area grow to fill a taller card. */
  className?: string;
}) {
  const selectId = useId();
  const [failed, setFailed] = useState<string | null>(null);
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
      <div className="@container">
        <div className="grid items-end gap-4 @sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <label className="label" htmlFor={selectId}>Style</label>
            <Select id={selectId} value={style} onChange={(event) => setStyle(event.target.value as BadgeStyle)}>
              {STYLES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </Select>
          </div>
          <div>
            <p className="label">Colour <span className="ml-1 font-normal text-muted">{BADGE_THEMES.find((item) => item.key === theme)?.label}</span></p>
            <div className="flex min-h-11 items-center">
              <SwatchPicker label="Badge colours" value={theme} options={BADGE_THEMES} colors={BADGE_BACKGROUNDS} onChange={setTheme} />
            </div>
          </div>
        </div>
      </div>

      <ReadmePreview
        compact={back === "/dashboard"}
        readme={readme}
        onReadme={setReadme}
        copyValue={markdown}
        copyLabel="Copy Markdown"
        badgeStyle={style === "flat" || style === "pill" ? "compact" : "button"}
      >
        {failed === src ? (
          <p role="status" className="text-center text-sm text-muted">Badge preview unavailable.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Your badge" onError={() => setFailed(src)} onLoad={() => setFailed(null)} className="h-auto max-w-full" />
        )}
      </ReadmePreview>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 basis-56 text-sm leading-5 text-muted [overflow-wrap:anywhere]">
          {numbersHidden ? (
            "Your support numbers are hidden, so badges show no count. You can show them again on your Page tab."
          ) : style === "goal" && !hasGoal ? (
            "No token goal yet, so this badge shows the button. Set a goal on your Overview and it shows your progress."
          ) : repo && back ? (
            <span className="font-medium text-ink">{repo}</span>
          ) : (
            "Copy the Markdown into your README. The count updates by itself."
          )}
          {repo && back && <span className="mt-1 block">{README_ACCESS_NOTE}</span>}
        </p>
        {/* GitHub asks for access, then the badge you picked here goes into the README (or a pull request). */}
        {repo && back && <ReadmeAddButton style={style} theme={theme} back={back} repo={repo} />}
      </div>
      {answer && <ReadmeBadgeMessage notice={answer} />}
    </div>
  );
}
