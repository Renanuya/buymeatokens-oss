"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { DirectoryCard } from "./directory-card";
import { HandleCard } from "./handle-card";
import { SupporterCountCard } from "./supporter-count-card";

type Address = {
  host: string;
  current: string;
  nextChange: string | null;
  redirectsUntil: string | null;
  cooldownDays: number;
  redirectDays: number;
};

type DirectoryPick = { listed: boolean; category: string; language: string };
/** `count` is the creator's own number: this row is where they see it while visitors don't. */
type SupporterCount = { shown: boolean; count: number };
type Directory = { initial: DirectoryPick; ready: boolean; categories: string[]; languages: string[] };

// /dashboard/settings#address, #directory and #supporter-count open their row; the page's own parts are opened by the page editor.
const ROW_IDS = ["address", "directory", "supporter-count"] as const;
type RowId = (typeof ROW_IDS)[number];
const isRowId = (value: string): value is RowId => (ROW_IDS as readonly string[]).includes(value);

function Tile({ icon }: { icon: SolidGlyphName }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-lilac text-ink">
      <SolidGlyph name={icon} className="size-4" />
    </span>
  );
}

/**
 * A setting as one line of a grouped list: its title, its value, and Edit to open the editor right under it, with the
 * setup's payment rows' motion. The editor mounts when the line opens, so it always starts from the saved value.
 */
function Row({
  id,
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: RowId;
  icon: SolidGlyphName;
  title: string;
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: () => ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    // Keep the editor while the line closes, then let it go so the next open starts fresh.
    const timer = setTimeout(() => setMounted(false), 520);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <div id={id} className={`scroll-mt-24 transition-colors duration-300 ${open ? "bg-tile/60" : ""}`}>
      <button
        type="button"
        id={`${id}-toggle`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-tile/60 sm:gap-4 sm:px-5"
      >
        <Tile icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-5 text-ink">{title}</span>
          <span className="mt-0.5 block truncate text-[13px] leading-5 text-ink/70">{summary}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-accent-text transition group-hover:brightness-90 dark-theme:group-hover:underline dark-theme:group-hover:brightness-100">
          {open ? "Close" : "Edit"}
          <SolidGlyph name="chevron-down" className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-toggle`} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
        <div>
          {(open || mounted) && (
            <div className="px-4 pb-6 pt-2 sm:pl-[4.5rem] sm:pr-5">
              <div className="max-w-2xl">{children()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** What isn't edited on the page itself: its address, the project directory and the supporter count, as lines of one card, each opening under itself. */
export function PageSettings({ address, directory, supporterCount }: { address: Address; directory: Directory; supporterCount: SupporterCount }) {
  const [open, setOpen] = useState<RowId | null>(null);
  const [listing, setListing] = useState(directory.initial);
  const [countShown, setCountShown] = useState(supporterCount.shown);

  useEffect(() => {
    const fromHash = () => {
      // Not decoded: the ids are plain letters, and a hash can hold anything.
      const id = window.location.hash.slice(1);
      if (!isRowId(id)) return;
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const toggle = (id: RowId) => () => setOpen((current) => (current === id ? null : id));

  return (
    <div className="card divide-y divide-line overflow-hidden">
      <Row id="address" icon="home" title="Page address" summary={`${address.host}/${address.current}`} open={open === "address"} onToggle={toggle("address")}>
        {() => <HandleCard {...address} />}
      </Row>
      <Row
        id="directory"
        icon="grid"
        title="Project directory"
        summary={listing.listed ? ["Listed", listing.category, listing.language].filter(Boolean).join(" · ") : "Not listed"}
        open={open === "directory"}
        onToggle={toggle("directory")}
      >
        {() => <DirectoryCard {...directory} initial={listing} onChange={setListing} />}
      </Row>
      <Row
        id="supporter-count"
        icon="users"
        title="Supporter count"
        summary={`${countShown ? "Shown" : "Hidden from visitors"} · ${supporterCount.count.toLocaleString("en-US")} ${supporterCount.count === 1 ? "supporter" : "supporters"}`}
        open={open === "supporter-count"}
        onToggle={toggle("supporter-count")}
      >
        {() => <SupporterCountCard initial={countShown} onChange={setCountShown} />}
      </Row>
    </div>
  );
}
