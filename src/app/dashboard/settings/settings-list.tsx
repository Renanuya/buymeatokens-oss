"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { DescriptionField, GoalField, ProjectFields, SocialFields, ThankYouField, TokenUseField } from "@/components/profile-fields";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { formatTokens, formatUsd } from "@/lib/format";
import type { RepoSuggestion } from "@/lib/github";
import { SUPPORT_BUNDLES, TOKEN_PRICE_CENTS, supportCents } from "@/lib/pricing";
import type { GoalPeriod } from "@/lib/profile";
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

function Tile({ icon }: { icon: SolidGlyphName }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lilac text-ink">
      <SolidGlyph name={icon} className="size-[18px]" />
    </span>
  );
}

/**
 * A setting as one row: what is on the page now, and a button that opens the editor under it (one row at a time, with
 * the setup's payment rows' motion). The editor mounts when the row opens, so it always starts from the saved value.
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
    // Keep the editor while the row closes, then let it go so the next open starts fresh.
    const timer = setTimeout(() => setMounted(false), 520);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <div
      id={id}
      className={`scroll-mt-8 rounded-2xl border bg-white transition duration-300 ${
        open ? "border-ink/20 shadow-[0_18px_40px_-28px_rgba(28,28,30,0.45)]" : "border-line hover:border-ink/25"
      }`}
    >
      <button
        type="button"
        id={`${id}-toggle`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-4 py-3.5 text-left sm:px-5"
      >
        <Tile icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-5 text-ink">{title}</span>
          <span className={`mt-0.5 block truncate text-[13px] leading-5 ${saved ? "font-semibold text-iris" : empty ? "text-muted" : "text-ink/70"}`}>
            {saved ? (
              <span className="inline-flex items-center gap-1.5">
                <SolidGlyph name="check" className="size-3" /> Saved
              </span>
            ) : (
              summary
            )}
          </span>
        </span>
        <span className="inline-flex h-9 shrink-0 items-center rounded-full border border-line px-3.5 text-sm font-semibold text-ink transition hover:border-ink/30">
          {open ? "Close" : empty ? "Add" : "Edit"}
        </span>
      </button>
      <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-toggle`} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
        <div>{(open || mounted) && <div className="border-t border-line px-4 pb-5 pt-5 sm:px-5">{children()}</div>}</div>
      </div>
    </div>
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
  const [saved, setSaved] = useState<RowId | null>(null);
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

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), 2600);
    return () => clearTimeout(timer);
  }, [saved]);

  const toggle = (id: RowId) => () => setOpen((current) => (current === id ? null : id));
  const close = () => setOpen(null);
  const done = (id: RowId) => () => {
    setOpen(null);
    setSaved(id);
  };
  const row = (id: RowId) => ({ id, open: open === id, saved: saved === id, onToggle: toggle(id) });

  const project = details.projectUrl ? `${details.projectName || details.projectUrl.replace(/^https?:\/\//, "")} · ${details.projectUrl.replace(/^https?:\/\//, "")}` : "";
  const links = SOCIAL_NETWORKS.filter((n) => details.socials[n.key]).map((n) => n.label);
  const goal =
    details.goalUnits !== null
      ? `${formatTokens(details.goalUnits)} tokens · ${formatUsd(supportCents(details.goalUnits))}${details.goalPeriod === "monthly" ? " · every month" : ""}`
      : "";

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-8 lg:grid-cols-12 lg:items-start">
      <section aria-labelledby="settings-page" className="lg:col-span-7">
        <h2 id="settings-page" className="mb-3 text-sm font-semibold text-muted">
          On your page
        </h2>
        <div className="space-y-2">
          <Row {...row("name")} icon="user" title="Display name" summary={details.displayName || "Not added"} empty={!details.displayName}>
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
          <Row {...row("project")} icon="folder" title="Project" summary={project || "Not linked"} empty={!project}>
            {() => (
              <RowForm onSaved={done("project")} onCancel={close}>
                <ProjectFields defaultUrl={details.projectUrl} defaultName={details.projectName} repos={repos} />
              </RowForm>
            )}
          </Row>
          <Row {...row("about")} icon="text" title="About" summary={firstLine(details.bio) || "Not added"} empty={!details.bio.trim()}>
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
            summary={firstLine(details.tokenUse) || "Not added"}
            empty={!details.tokenUse.trim()}
          >
            {() => (
              <RowForm onSaved={done("token-use")} onCancel={close}>
                <TokenUseField defaultValue={details.tokenUse} />
              </RowForm>
            )}
          </Row>
          <Row {...row("thank-you")} icon="heart" title="Thank-you note" summary={details.thankYou || "Not added"} empty={!details.thankYou}>
            {() => (
              <RowForm onSaved={done("thank-you")} onCancel={close}>
                <ThankYouField defaultValue={details.thankYou} />
              </RowForm>
            )}
          </Row>
          <Row {...row("goal")} icon="flag" title="Goal" summary={goal || "No goal"} empty={!goal}>
            {() => (
              <RowForm onSaved={done("goal")} onCancel={close}>
                <GoalField defaultValue={details.goalUnits} defaultPeriod={details.goalPeriod} />
              </RowForm>
            )}
          </Row>
          <Row {...row("links")} icon="link" title="Links" summary={links.join(", ") || "Not added"} empty={!links.length}>
            {() => (
              <RowForm onSaved={done("links")} onCancel={close}>
                <SocialFields defaultValue={details.socials} />
                <p className="text-xs text-muted">Shown under your name. Leave a field empty to remove it.</p>
              </RowForm>
            )}
          </Row>
        </div>
      </section>

      <section aria-labelledby="settings-address" className="lg:col-span-5">
        <h2 id="settings-address" className="mb-3 text-sm font-semibold text-muted">
          Address and visibility
        </h2>
        <div className="space-y-2">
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
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3.5 sm:px-5">
            <Tile icon="wallet" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-5 text-ink">Support amounts</p>
              <p className="mt-0.5 text-[13px] leading-5 text-muted">
                {SUPPORT_BUNDLES.map((n) => `${n}M`).join(", ")} AI tokens or any amount. 1M AI tokens ={" "}
                {formatUsd(TOKEN_PRICE_CENTS)} on every page.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
