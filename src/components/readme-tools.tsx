"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BadgeBuilder } from "@/components/badge-builder";
import { WallBuilder } from "@/components/wall-builder";
import { WebsiteBuilder } from "@/components/website-builder";

type Tab = "badge" | "wall" | "website";

const TABS: { key: Tab; label: string; hash: string }[] = [
  { key: "badge", label: "Badge", hash: "#readme-badge" },
  { key: "wall", label: "Supporter wall", hash: "#supporter-wall" },
  { key: "website", label: "Website", hash: "#website-button" },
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
}: {
  username: string;
  pageUrl: string;
  base: string;
  hasGoal: boolean;
}) {
  const [tab, setTab] = useState<Tab>("badge");
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (index: number) => {
    const selected = TABS[index];
    setTab(selected.key);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${selected.hash}`);
  };

  useEffect(() => {
    const fromHash = () => {
      const match = TABS.find((t) => t.hash === window.location.hash);
      setTab(match?.key ?? "badge");
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromHash);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener("popstate", fromHash);
    };
  }, []);

  return (
    <div className="mt-3 flex flex-1 flex-col">
      <div role="tablist" aria-label="Ways to get found" className="grid grid-cols-3 gap-1 rounded-xl bg-paper p-1">
        {TABS.map((t, index) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            ref={(element) => { buttons.current[index] = element; }}
            id={`${id}-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`${id}-panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(event) => {
              if (event.altKey || event.ctrlKey || event.metaKey) return;
              const next = event.key === "ArrowRight" ? (index + 1) % TABS.length
                : event.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length
                : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              select(next);
              buttons.current[next]?.focus();
            }}
            className={`min-h-12 rounded-lg px-1 py-2 text-sm font-semibold transition ${
              tab === t.key ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {TABS.map((t) => (
        <div key={t.key} role="tabpanel" id={`${id}-panel-${t.key}`} aria-labelledby={`${id}-tab-${t.key}`}
          hidden={tab !== t.key} tabIndex={0} className={tab === t.key ? "mt-4 flex flex-1 flex-col" : "hidden"}>
          {t.key === "badge" && <BadgeBuilder username={username} pageUrl={pageUrl} base={base} hasGoal={hasGoal} className="flex flex-1 flex-col" />}
          {t.key === "wall" && <WallBuilder username={username} pageUrl={pageUrl} base={base} />}
          {t.key === "website" && <WebsiteBuilder username={username} pageUrl={pageUrl} base={base} />}
        </div>
      ))}
    </div>
  );
}
