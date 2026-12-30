"use client";

import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { BadgeBuilder } from "@/components/badge-builder";
import type { ReadmeBadgeNotice } from "@/lib/readme-badge";
import { nextTabIndex } from "@/lib/tab-keys";
import { WallBuilder } from "@/components/wall-builder";
import { WebsiteBuilder } from "@/components/website-builder";
import { sectionOption } from "@/components/ui/tab-links";

type Tab = "badge" | "wall" | "website" | "stream";

const TABS: { key: Tab; label: string; hash: string }[] = [
  { key: "badge", label: "Badge", hash: "#readme-badge" },
  { key: "wall", label: "Supporter wall", hash: "#supporter-wall" },
  { key: "website", label: "Website", hash: "#website-button" },
  { key: "stream", label: "Stream", hash: "#stream-alerts" },
];

/**
 * What brings people to the creator's page, as three tabs: the README badge, the README supporter wall and a button
 * for their own website. `/dashboard#supporter-wall` and `#website-button` open their tab.
 */
export function ReadmeTools({
  username,
  pageUrl,
  base,
  hasGoal,
  numbersHidden = false,
  repo = null,
  notice = null,
  stream,
}: {
  username: string;
  pageUrl: string;
  base: string;
  hasGoal: boolean;
  /** Whether the creator hides their support numbers. */
  numbersHidden?: boolean;
  /** The creator's GitHub project, for "Add to README". */
  repo?: string | null;
  notice?: ReadmeBadgeNotice | null;
  /** What the Stream tab holds. */
  stream: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("badge");

  useEffect(() => {
    const fromHash = () => {
      const match = TABS.find((t) => t.hash === window.location.hash);
      if (match) setTab(match.key);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // Arrows, Home and End select the tab and move focus to it; the other tabs are skipped by Tab.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const to = nextTabIndex(e.key, TABS.findIndex((t) => t.key === tab), TABS.length);
    if (to === null) return;
    e.preventDefault();
    setTab(TABS[to].key);
    document.getElementById(`readme-tab-${TABS[to].key}`)?.focus();
  };

  return (
    <div className="mt-3 flex flex-1 flex-col">
      <div role="tablist" aria-label="Ways to get found" onKeyDown={onKeyDown} className="flex border-b border-line *:min-w-0! *:flex-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`readme-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`readme-panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            onClick={() => setTab(t.key)}
            className={sectionOption(tab === t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {/* All panels size the same grid cell. Only the active one accepts focus or pointer input. */}
      <div className="mt-4 grid min-w-0 flex-1 grid-cols-1">
        {TABS.map(({ key }) => (
          <div
            key={key}
            role="tabpanel"
            id={`readme-panel-${key}`}
            aria-labelledby={`readme-tab-${key}`}
            aria-hidden={tab !== key}
            inert={tab !== key}
            className={`col-start-1 row-start-1 flex min-w-0 flex-col ${tab === key ? "fade-in" : "invisible"}`}
          >
            {key === "badge" && (
              <BadgeBuilder username={username} base={base} hasGoal={hasGoal} numbersHidden={numbersHidden} repo={repo} back="/dashboard" notice={notice} className="flex flex-1 flex-col" />
            )}
            {key === "wall" && <WallBuilder username={username} pageUrl={pageUrl} base={base} />}
            {key === "stream" && stream}
            {key === "website" && <WebsiteBuilder username={username} pageUrl={pageUrl} base={base} />}
          </div>
        ))}
      </div>
    </div>
  );
}
