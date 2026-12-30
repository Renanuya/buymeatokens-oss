import type { KeyboardEvent } from "react";
import Link from "next/link";
import { nextTabIndex } from "@/lib/tab-keys";

/** The box and its options, shared with Segmented: the current choice uses the same contrast as the theme picker. */
export const TRACK = "bg-track p-1";
export const trackOption = (picked: boolean) =>
  `inline-flex min-h-9 pointer-coarse:min-h-11 min-w-0 flex-auto items-center justify-center rounded-full px-2 sm:px-3 text-center text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
    picked ? "bg-action text-on-action shadow-raised" : "text-muted hover:bg-tile hover:text-ink"
  }`;

// Equal columns keep a period or stage under the pointer when its page changes.
const sectionOption = (picked: boolean) =>
  `inline-flex min-h-11 min-w-0 items-center justify-center border-b-2 px-1 py-2 text-center text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:min-w-28 sm:px-4 big-text:flex-auto ${
    picked ? "border-selected-edge text-selected-text" : "border-transparent text-muted hover:border-button-hover-edge hover:text-ink"
  }`;

/**
 * Tabs that are links: a period, a filter, a view with its own address. For a choice that stays on the page, use
 * Segmented. Wrap at large text sizes so the current choice stays visible. `className` is for layout only.
 */
export function TabLinks({
  label,
  items,
  scroll,
  variant = "track",
  className,
}: {
  label: string;
  items: { href: string; label: string; current: boolean }[];
  /** False keeps the page where it is when a tab is opened. */
  scroll?: boolean;
  /** Section navigation above a list, or a compact track inside a page. */
  variant?: "section" | "track";
  className?: string;
}) {
  const section = variant === "section";
  const layout = section
    ? `grid auto-cols-fr grid-flow-col border-b border-line sm:flex ${items.length % 2 === 0 ? "big-text:grid-flow-row big-text:grid-cols-2" : "big-text:flex big-text:flex-wrap"}`
    : `flex w-fit max-w-full flex-wrap rounded-panel sm:rounded-full ${TRACK}`;
  const option = section ? sectionOption : trackOption;
  return (
    <nav aria-label={label} className={`${layout}${className ? ` ${className}` : ""}`}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} scroll={scroll} aria-current={item.current ? "page" : undefined} className={option(item.current)}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Tabs that switch a panel in place, in the look of TabLinks' "section". The panel is yours: give it role="tabpanel",
 * `aria-labelledby={`${id}-tab-${key}`}` and the id that `panelId` answers for its key.
 */
export function PanelTabs<T extends string>({ id, label, tabs, current, panelId, onChange }: {
  /** Starts the ids of the tabs: `${id}-tab-${key}`. */
  id: string;
  label: string;
  tabs: readonly { key: T; label: string }[];
  current: T;
  panelId: (key: T) => string;
  onChange: (key: T) => void;
}) {
  // Arrows, Home and End select the tab and move focus to it; the other tabs are skipped by Tab.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const to = nextTabIndex(e.key, tabs.findIndex((t) => t.key === current), tabs.length);
    if (to === null) return;
    e.preventDefault();
    onChange(tabs[to].key);
    document.getElementById(`${id}-tab-${tabs[to].key}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex border-b border-line max-sm:*:flex-auto">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          id={`${id}-tab-${t.key}`}
          aria-selected={current === t.key}
          aria-controls={panelId(t.key)}
          tabIndex={current === t.key ? 0 : -1}
          onClick={() => onChange(t.key)}
          className={sectionOption(current === t.key)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
