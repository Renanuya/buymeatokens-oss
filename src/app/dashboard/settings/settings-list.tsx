"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { FormMessage, type ActionState } from "@/components/form-message";
import { Glyph, SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { DescriptionField, GoalField, ProjectFields, SocialFields, ThankYouField, TokenUseField } from "@/components/profile-fields";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { formatTokens, formatUsd } from "@/lib/format";
import type { RepoSuggestion } from "@/lib/github";
import { SUPPORT_BUNDLES, TOKEN_PRICE_CENTS, supportCents } from "@/lib/pricing";
import { displayUrl, githubRepo, hasProjectNameText, type GoalPeriod } from "@/lib/profile";
import { SOCIAL_NETWORKS, type Socials } from "@/lib/socials";
import { updateProfileAction } from "../actions";
import { DirectoryCard } from "./directory-card";
import { HandleCard } from "./handle-card";

export type PageDetails = {
  displayName: string;
  projectUrl: string;
  projectName: string;
  bio: string;
  tokenUse: string;
  thankYou: string;
  goalUnits: number | null;
  goalPeriod: GoalPeriod;
  socials: Socials;
};

type Address = {
  host: string;
  current: string;
  nextChange: string | null;
  redirectsUntil: string | null;
  cooldownDays: number;
  redirectDays: number;
};

type DirectoryPick = { listed: boolean; category: string; language: string };
type Directory = { initial: DirectoryPick; ready: boolean; categories: string[]; languages: string[] };

// Links elsewhere (the setup summary, the dashboard's goal card, old setup URLs) open a row by its id.
const ROW_IDS = ["name", "project", "about", "token-use", "thank-you", "goal", "links", "address", "directory"] as const;
type RowId = (typeof ROW_IDS)[number];
const isRowId = (value: string): value is RowId => (ROW_IDS as readonly string[]).includes(value);

/** One line of a Markdown text, without its marks, for a summary. */
function firstLine(text: string): string {
  return (text.trim().split("\n")[0] ?? "").replace(/\]\([^)]*\)/g, "").replace(/[*_`#>[\]]/g, "").trim();
}

/** The project as one short line: "Name · owner/repo", or just "owner/repo" when the name is the repo's own. */
function projectSummary(url: string, name: string): string {
  if (!url) return "";
  const repo = githubRepo(url) ?? displayUrl(url);
  const shown = hasProjectNameText(name) ? name.trim() : "";
  return shown && shown.toLowerCase() !== repo.split("/").pop()?.toLowerCase() ? `${shown} · ${repo}` : repo;
}

function Tile({ icon }: { icon: SolidGlyphName }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-lilac text-ink">
      <SolidGlyph name={icon} className="size-4" />
    </span>
  );
}

/**
 * A setting as one line of a grouped list: its title, what's on the page now, and Edit (or Add) to open the editor
 * right under it, one line at a time, with the setup's payment rows' motion. The editor mounts when the line opens, so
 * it always starts from the saved value; after a save the line closes and says "Saved" for a moment.
 */
function Row({
  id,
  icon,
  title,
  summary,
  empty,
  open,
  saved,
  onToggle,
  children,
}: {
  id: RowId;
  icon: SolidGlyphName;
  title: string;
  summary: ReactNode;
  empty: boolean;
  open: boolean;
  saved: boolean;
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
    <div id={id} className={`scroll-mt-24 transition-colors duration-300 ${open ? "bg-paper/60" : ""}`}>
      <button
        type="button"
        id={`${id}-toggle`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-paper/60 sm:gap-4 sm:px-5"
      >
        <Tile icon={icon} />
        <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
          <span className="flex items-center gap-2 text-sm font-semibold leading-5 text-ink sm:w-48 sm:shrink-0">
            {title}
            {saved && !open && (
              <span className={`${styles.feedback} inline-flex items-center gap-1 text-xs font-semibold text-iris`}>
                <SolidGlyph name="check" className="size-3" />
                Saved
              </span>
            )}
          </span>
          <span className={`mt-0.5 block truncate text-[13px] leading-5 sm:mt-0 sm:min-w-0 sm:flex-1 ${empty ? "text-muted" : "text-ink/75"}`}>
            {summary}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ink/60 transition group-hover:text-ink">
          {open ? "Close" : empty ? "Add" : "Edit"}
          <Glyph name="chevron-down" className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-toggle`} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
        <div>
          {(open || mounted) && (
            // Lined up with the titles, and no wider than a form reads well.
            <div className="px-4 pb-6 pt-2 sm:pl-[4.5rem] sm:pr-5">
              <div className="max-w-2xl">{children()}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** A titled group of lines in one card, divided by hairlines. */
function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-sm font-semibold text-muted">
        {title}
      </h2>
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
    </section>
  );
}

/** The editor in a row: its fields, then Cancel and Save. Only the fields it holds are saved. */
function RowForm({ children, onSaved, onCancel }: { children: ReactNode; onSaved: () => void; onCancel: () => void }) {
  const [state, action] = useActionState<ActionState, FormData>(updateProfileAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const saved = useRef(onSaved);
  saved.current = onSaved;
  useEffect(() => {
    if (state.message) saved.current();
  }, [state]);
  return (
    <form action={action} onInput={onInput} className="space-y-5">
      <div>
        <div className="space-y-5">{children}</div>
        {answer.error && <FormMessage state={answer} className="mt-2" />}
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-12 items-center rounded-full px-5 text-sm font-semibold text-muted transition hover:bg-paper hover:text-ink"
        >
          Cancel
        </button>
        <SubmitButton pendingText="Saving…" className="btn-dark min-w-[7.5rem]">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}

export function SettingsList({
  details,
  repos,
  aiDrafts,
  address,
  directory,
}: {
  details: PageDetails;
  repos: RepoSuggestion[];
  /** Whether "Write with AI" shows on the description. */
  aiDrafts: boolean;
  address: Address;
  directory: Directory;
}) {
  const [open, setOpen] = useState<RowId | null>(null);
  const [saved, setSaved] = useState<{ id: RowId; at: number } | null>(null);
  const [listing, setListing] = useState(directory.initial);

  // A link to /dashboard/settings#goal (and the others) opens that row.
  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!isRowId(id)) return;
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" }));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // Each save restarts the "Saved" moment, even on the same row.
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), 2400);
    return () => clearTimeout(timer);
  }, [saved]);

  const toggle = (id: RowId) => () => setOpen((current) => (current === id ? null : id));
  const close = () => setOpen(null);
  const done = (id: RowId) => () => {
    setOpen(null);
    setSaved({ id, at: Date.now() });
  };
  const row = (id: RowId) => ({ id, open: open === id, saved: saved?.id === id, onToggle: toggle(id) });

  const project = projectSummary(details.projectUrl, details.projectName);
  const links = SOCIAL_NETWORKS.filter((n) => details.socials[n.key]).map((n) => n.label);
  const goal =
    details.goalUnits !== null
      ? `${formatTokens(details.goalUnits)} tokens · ${formatUsd(supportCents(details.goalUnits))}${details.goalPeriod === "monthly" ? " · every month" : ""}`
      : "";

  return (
    <div className="space-y-8">
      <Group id="settings-page" title="On your page">
        <Row {...row("name")} icon="user" title="Display name" summary={details.displayName || "Your name or your project's"} empty={!details.displayName}>
          {() => (
            <RowForm onSaved={done("name")} onCancel={close}>
              <div>
                <label htmlFor="displayName" className="label">
                  Display name
                </label>
                <input id="displayName" name="displayName" required maxLength={60} defaultValue={details.displayName} className="field" />
                <p className="mt-2 text-xs text-muted">Your name or your project&apos;s.</p>
              </div>
            </RowForm>
          )}
        </Row>
        <Row {...row("project")} icon="folder" title="Project" summary={project || "The GitHub repo people support"} empty={!project}>
          {() => (
            <RowForm onSaved={done("project")} onCancel={close}>
              <ProjectFields defaultUrl={details.projectUrl} defaultName={hasProjectNameText(details.projectName) ? details.projectName : ""} repos={repos} />
            </RowForm>
          )}
        </Row>
        <Row {...row("about")} icon="text" title="About" summary={firstLine(details.bio) || "A few lines about your project"} empty={!details.bio.trim()}>
          {() => (
            <RowForm onSaved={done("about")} onCancel={close}>
              <DescriptionField defaultValue={details.bio} ai={aiDrafts ? { projectUrl: details.projectUrl } : undefined} />
            </RowForm>
          )}
        </Row>
        <Row
          {...row("token-use")}
          icon="token"
          title="Where the tokens go"
          summary={firstLine(details.tokenUse) || "What the AI tokens pay for"}
          empty={!details.tokenUse.trim()}
        >
          {() => (
            <RowForm onSaved={done("token-use")} onCancel={close}>
              <TokenUseField defaultValue={details.tokenUse} />
            </RowForm>
          )}
        </Row>
        <Row {...row("thank-you")} icon="heart" title="Thank-you note" summary={details.thankYou || "What supporters see after they pay"} empty={!details.thankYou}>
          {() => (
            <RowForm onSaved={done("thank-you")} onCancel={close}>
              <ThankYouField defaultValue={details.thankYou} />
            </RowForm>
          )}
        </Row>
        <Row {...row("goal")} icon="flag" title="Goal" summary={goal || "A token goal with a progress bar"} empty={!goal}>
          {() => (
            <RowForm onSaved={done("goal")} onCancel={close}>
              <GoalField defaultValue={details.goalUnits} defaultPeriod={details.goalPeriod} />
            </RowForm>
          )}
        </Row>
        <Row {...row("links")} icon="link" title="Links" summary={links.join(", ") || "Your other profiles and your site"} empty={!links.length}>
          {() => (
            <RowForm onSaved={done("links")} onCancel={close}>
              <SocialFields defaultValue={details.socials} />
              <p className="text-xs text-muted">Shown under your name. Leave a field empty to remove it.</p>
            </RowForm>
          )}
        </Row>
      </Group>

      <Group id="settings-address" title="Address and visibility">
        <Row {...row("address")} icon="home" title="Page address" summary={`${address.host}/${address.current}`} empty={false}>
          {() => <HandleCard {...address} />}
        </Row>
        <Row
          {...row("directory")}
          icon="grid"
          title="Project directory"
          summary={listing.listed ? ["Listed", listing.category, listing.language].filter(Boolean).join(" · ") : "Not listed"}
          empty={false}
        >
          {() => <DirectoryCard {...directory} initial={listing} onChange={setListing} />}
        </Row>
      </Group>

      {/* Not a setting: the same on every page, so it's a note rather than a row. */}
      <p className="flex items-start gap-2 text-[13px] leading-5 text-muted">
        <SolidGlyph name="wallet" className="mt-0.5 size-4 shrink-0" />
        Supporters pick {SUPPORT_BUNDLES.map((n) => `${n}M`).join(", ")} AI tokens or any amount. 1M AI tokens ={" "}
        {formatUsd(TOKEN_PRICE_CENTS)} on every page.
      </p>
    </div>
  );
}
