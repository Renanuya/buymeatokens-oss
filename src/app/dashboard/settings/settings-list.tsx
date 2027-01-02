"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { formatTokens, formatUsd } from "@/lib/format";
import { supportCents } from "@/lib/pricing";
import { DirectoryCard } from "./directory-card";
import { HandleCard } from "./handle-card";
import { LookCard } from "./look-card";
import { LookIntro, LookLocked } from "./look-premium";
import { lookIntroSeenAction } from "../actions";
import { useLook } from "./preview-scope";
import { SupportAmountsCard } from "./support-amounts-card";
import { SupportNumbersCard } from "./support-numbers-card";
import { IconTile } from "@/components/ui/icon-tile";
import { Card } from "@/components/ui/card";

type Address = {
  host: string;
  current: string;
  nextChange: string | null;
  redirectsUntil: string | null;
  cooldownDays: number;
  redirectDays: number;
};

type DirectoryPick = { listed: boolean; category: string; language: string };
/** The totals are the creator's own: this row shows them while visitors don't see any. */
type SupportNumbers = { shown: boolean; supporters: number; units: number };
type Directory = { initial: DirectoryPick; ready: boolean; categories: string[]; languages: string[] };

// /dashboard/settings#look, #address, #directory, #support-amounts and #support-numbers open their row; the page's own parts are opened by the page editor.
const ROW_IDS = ["look", "address", "directory", "support-amounts", "support-numbers"] as const;
type RowId = (typeof ROW_IDS)[number];
const LOOK_ROWS: readonly RowId[] = ["look"];
const LIST_ROWS: readonly RowId[] = ["address", "directory", "support-amounts", "support-numbers"];
const isRowId = (value: string): value is RowId => (ROW_IDS as readonly string[]).includes(value);

function Tile({ icon }: { icon: SolidGlyphName }) {
  return (
    <IconTile size="sm" tone="strong">
      <SolidGlyph name={icon} />
    </IconTile>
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
  marked = true,
  open,
  onToggle,
  children,
}: {
  id: RowId;
  icon: SolidGlyphName;
  title: string;
  summary: ReactNode;
  /** Sets the open line apart from the others. Off for a line with a card to itself. */
  marked?: boolean;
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
    <div id={id} className={`scroll-mt-24 transition-colors duration-300 ${open && marked ? "bg-tile" : ""}`}>
      <button
        type="button"
        id={`${id}-toggle`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-tile sm:gap-4 sm:px-5"
      >
        <Tile icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-5 text-ink">{title}</span>
          <span className="mt-0.5 block truncate text-note leading-5 text-muted">{summary}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-note font-semibold text-accent-text transition group-hover:text-link-hover">
          {open ? "Close" : "Edit"}
          <SolidGlyph name="chevron-down" className={`size-3 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-toggle`} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
        <div>
          {(open || mounted) && (
            <div className="px-4 pb-6 pt-2 sm:pl-18 sm:pr-5">
              <div className="max-w-2xl">{children()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Which row is open, starting from the address bar's hash when it names one of `ids`. */
function useOpenRow(ids: readonly RowId[]) {
  const [open, setOpen] = useState<RowId | null>(null);
  const names = ids.join(" ");
  useEffect(() => {
    const fromHash = () => {
      // Not decoded: the ids are plain letters, and a hash can hold anything.
      const id = window.location.hash.slice(1);
      if (!isRowId(id) || !names.split(" ").includes(id)) return;
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [names]);
  return { open, toggle: (id: RowId) => () => setOpen((current) => (current === id ? null : id)) };
}

/** The page's look, above the page itself, so what is picked can be seen on it. */
export function LookSettings({ premium, introSeen, off }: {
  premium: boolean;
  /** Whether the creator was already told that this is a premium feature. */
  introSeen: boolean;
  /** An admin switched the look off. */
  off: boolean;
}) {
  const [intro, setIntro] = useState(premium && !introSeen);
  const { look, setLook, saved } = useLook();
  const { open, toggle } = useOpenRow(LOOK_ROWS);
  return (
    <Card inset="none" className="overflow-hidden">
      <Row
        id="look"
        icon="sparkles"
        title="Look"
        marked={false}
        summary={!premium ? "Premium" : off ? "Switched off by us" : saved ? "Your own" : "Default"}
        open={open === "look"}
        onToggle={() => {
          // Closed without saving, the page goes back to how visitors see it.
          if (open === "look" && look !== saved) setLook(saved);
          toggle("look")();
        }}
      >
        {() => (premium ? <LookCard off={off} /> : <LookLocked />)}
      </Row>
      {intro && open === "look" && (
        <LookIntro
          onClose={() => {
            setIntro(false);
            // If this doesn't go through, they read it once more next time.
            lookIntroSeenAction().catch(() => {});
          }}
        />
      )}
    </Card>
  );
}

/** What isn't edited on the page itself: its address, the project directory, the support amounts and the support numbers, as lines of one card, each opening under itself. */
export function PageSettings({ address, directory, amounts, supportNumbers }: {
  address: Address;
  directory: Directory;
  /** The three amounts on the support card, in millions of tokens. */
  amounts: number[];
  supportNumbers: SupportNumbers;
}) {
  const { open, toggle } = useOpenRow(LIST_ROWS);
  const [listing, setListing] = useState(directory.initial);
  const [numbersShown, setNumbersShown] = useState(supportNumbers.shown);

  return (
    <Card inset="none" className="divide-y divide-line overflow-hidden">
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
        id="support-amounts"
        icon="token"
        title="Support amounts"
        summary={amounts.map((n) => formatUsd(supportCents(n))).join(" · ")}
        open={open === "support-amounts"}
        onToggle={toggle("support-amounts")}
      >
        {() => <SupportAmountsCard initial={amounts} />}
      </Row>
      <Row
        id="support-numbers"
        icon="users"
        title="Support numbers"
        summary={`${numbersShown ? "Shown" : "Hidden"} · ${supportNumbers.supporters.toLocaleString("en-US")} ${supportNumbers.supporters === 1 ? "supporter" : "supporters"}, ${formatTokens(supportNumbers.units)} tokens`}
        open={open === "support-numbers"}
        onToggle={toggle("support-numbers")}
      >
        {() => <SupportNumbersCard initial={numbersShown} onChange={setNumbersShown} />}
      </Row>
    </Card>
  );
}
