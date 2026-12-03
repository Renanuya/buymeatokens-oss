"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CreatorPageBody, EDITABLE_PARTS, type CreatorPageModel, type EditablePart } from "@/components/creator-page";
import { SolidGlyph } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { DescriptionField, GoalField, ProjectFields, SocialFields, ThankYouField, TokenUseField } from "@/components/profile-fields";
import type { RepoStats, RepoSuggestion } from "@/lib/github";
import { draftPage, type PageDraft } from "@/lib/page-draft";
import { githubRepo, hasProjectNameText, normalizeProjectUrl, type GoalPeriod } from "@/lib/profile";
import { previewRepoStatsAction } from "./preview-actions";
import { RowForm } from "./settings-list";

const TITLES: Record<EditablePart, string> = {
  name: "Display name",
  goal: "Token goal",
  project: "Project",
  about: "About",
  "token-use": "Where the tokens go",
  links: "Links",
  "thank-you": "Thank-you note",
};

const HINTS: Record<EditablePart, string> = {
  name: "Your name or your project's.",
  goal: "A target with a progress bar, once or every month.",
  project: "The GitHub repo people support.",
  about: "A few lines about what you're building.",
  "token-use": "What the AI tokens pay for.",
  links: "Your other profiles and your site.",
  "thank-you": "A note pinned above your supporters.",
};

// Which draft key each part fills.
const KEY: Record<EditablePart, keyof PageDraft> = {
  name: "name",
  goal: "goal",
  project: "project",
  about: "bio",
  "token-use": "tokenUse",
  links: "socials",
  "thank-you": "thankYou",
};

const isPart = (value: string): value is EditablePart => (EDITABLE_PARTS as readonly string[]).includes(value);

/**
 * A part of the page as the editor shows it, in the brand's iris. Filled: the part inside a dashed outline, with a
 * pencil on its corner. Empty: a dashed box that says what goes there, with Add. Open: the part as it will look, live,
 * with its fields folding open under it (the setup's panel motion); closing folds them away again.
 */
function EditFrame({
  part,
  content,
  editing,
  onEdit,
  children,
}: {
  part: EditablePart;
  content: ReactNode | null;
  editing: boolean;
  onEdit: () => void;
  children: ReactNode;
}) {
  const title = TITLES[part];
  // The name is one line of text with the stats right under it, so its outline sits closer.
  const tight = part === "name";
  const frame = useRef<HTMLDivElement>(null);
  // The fields stay while they fold away, then go, so the next open starts from what's saved.
  const [mounted, setMounted] = useState(editing);
  useEffect(() => {
    if (editing) {
      setMounted(true);
      const focus = setTimeout(() => frame.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea")?.focus({ preventScroll: true }), 60);
      // Once open, the whole part (fields included) comes into view if it ran off the screen.
      const reveal = setTimeout(() => frame.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 470);
      return () => {
        clearTimeout(focus);
        clearTimeout(reveal);
      };
    }
    const timer = setTimeout(() => setMounted(false), 480);
    return () => clearTimeout(timer);
  }, [editing]);

  const outline = editing ? "outline outline-iris" : content ? "outline-dashed outline-iris/40 hover:outline-iris" : "outline-none";
  return (
    <div
      id={part}
      ref={frame}
      className={`relative scroll-mt-28 rounded-[18px] outline-2 transition-[outline-color] duration-300 ${tight ? "outline-offset-[5px]" : "outline-offset-[10px]"} ${outline}`}
    >
      {content ?? (
        <button
          type="button"
          id={`edit-${part}`}
          onClick={onEdit}
          disabled={editing}
          aria-expanded={editing}
          className="group flex w-full items-center gap-4 rounded-[18px] border-2 border-dashed border-iris/35 bg-lilac-soft/40 px-5 py-4 text-left transition hover:border-iris hover:bg-lilac-soft/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris disabled:cursor-default disabled:hover:border-iris/35 disabled:hover:bg-lilac-soft/40"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold leading-6 tracking-tight text-ink">{title}</span>
            <span className="mt-0.5 block text-sm leading-5 text-muted">{HINTS[part]}</span>
          </span>
          <span
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-iris px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(91,108,242,0.8)] transition duration-300 ${
              editing ? "scale-95 opacity-0" : "group-hover:brightness-110"
            }`}
          >
            <SolidGlyph name="plus" className="size-3" />
            Add
          </span>
        </button>
      )}
      {content && !editing && (
        <button
          type="button"
          id={`edit-${part}`}
          onClick={onEdit}
          aria-label={`Edit ${title.toLowerCase()}`}
          title={`Edit ${title.toLowerCase()}`}
          className={`absolute z-10 grid place-items-center rounded-full bg-iris text-white shadow-[0_8px_20px_-8px_rgba(91,108,242,0.8)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris ${
            tight ? "-right-3 -top-3 size-8" : "-right-4 -top-4 size-9"
          }`}
        >
          <SolidGlyph name="pencil" className={tight ? "size-3.5" : "size-4"} />
        </button>
      )}
      <div className={`expand ${styles.panel}`} data-open={editing ? "" : undefined} inert={!editing}>
        <div>
          {(editing || mounted) && (
            <div className="pt-5">
              <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_18px_40px_-30px_rgba(28,28,30,0.45)] sm:p-5">{children}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The goal's two values reported together, since the page shows both. */
function GoalEditor({ saved, onDraft }: { saved: CreatorPageModel; onDraft: (draft: PageDraft) => void }) {
  const goal = useRef<{ units: number | null; period: GoalPeriod }>({
    units: saved.goal?.units ?? null,
    period: saved.goal?.period ?? "one-time",
  });
  const change = (next: Partial<{ units: number | null; period: GoalPeriod }>) => {
    goal.current = { ...goal.current, ...next };
    onDraft({ goal: goal.current });
  };
  return (
    <GoalField
      defaultValue={saved.goal?.units ?? null}
      defaultPeriod={saved.goal?.period ?? "one-time"}
      onValueChange={(units) => change({ units })}
      onPeriodChange={(period) => change({ period })}
    />
  );
}

/** A part's fields, saved on their own; each change shows on the page at once. */
function PartEditor({
  part,
  saved,
  repos,
  aiDrafts,
  onDraft,
  onClose,
}: {
  part: EditablePart;
  saved: CreatorPageModel;
  repos: RepoSuggestion[];
  aiDrafts: boolean;
  onDraft: (draft: PageDraft) => void;
  onClose: () => void;
}) {
  const fields = (() => {
    switch (part) {
      case "name":
        return (
          <div>
            <label htmlFor="displayName" className="label">
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              required
              maxLength={60}
              defaultValue={saved.name}
              onChange={(e) => onDraft({ name: e.target.value })}
              className="field"
            />
          </div>
        );
      case "project":
        return (
          <ProjectFields
            defaultUrl={saved.projectUrl ?? ""}
            defaultName={saved.projectName && hasProjectNameText(saved.projectName) ? saved.projectName : ""}
            repos={repos}
            onValueChange={(project) => onDraft({ project })}
          />
        );
      case "about":
        return (
          <DescriptionField
            defaultValue={saved.bio}
            onValueChange={(bio) => onDraft({ bio })}
            ai={aiDrafts ? { projectUrl: saved.projectUrl ?? "" } : undefined}
          />
        );
      case "token-use":
        return <TokenUseField defaultValue={saved.tokenUse} onValueChange={(tokenUse) => onDraft({ tokenUse })} />;
      case "thank-you":
        return <ThankYouField defaultValue={saved.thankYou} onValueChange={(thankYou) => onDraft({ thankYou })} />;
      case "goal":
        return <GoalEditor saved={saved} onDraft={onDraft} />;
      case "links":
        return (
          <>
            <SocialFields defaultValue={saved.socials} onValueChange={(socials) => onDraft({ socials })} />
            <p className="text-xs text-muted">Shown under your name. Leave a field empty to remove it.</p>
          </>
        );
    }
  })();
  return (
    <RowForm onSaved={onClose} onCancel={onClose}>
      {fields}
    </RowForm>
  );
}

/**
 * The page editor: the creator's real page, drawn by the same component as /<username>, with every part editable
 * where it sits and paying switched off. What's typed shows on the page at once; each part saves on its own.
 * /dashboard/settings#about (and the other parts) opens that part.
 */
export function PageEditor({ saved, repos, aiDrafts }: { saved: CreatorPageModel; repos: RepoSuggestion[]; aiDrafts: boolean }) {
  const [open, setOpen] = useState<EditablePart[]>([]);
  const [draft, setDraft] = useState<PageDraft>({});
  const [typed, setTyped] = useState<{ repo: string; stats: RepoStats | null } | null>(null);

  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!isPart(id)) return;
      setOpen((current) => (current.includes(id) ? current : [...current, id]));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // GitHub's numbers for a newly typed project, a moment after typing stops.
  const link = draft.project ? normalizeProjectUrl(draft.project.url) : null;
  const typedRepo = link && "url" in link && link.url ? githubRepo(link.url) : null;
  const savedRepo = githubRepo(saved.projectUrl);
  useEffect(() => {
    if (!typedRepo || typedRepo.toLowerCase() === savedRepo?.toLowerCase()) return;
    let live = true;
    const timer = setTimeout(() => {
      previewRepoStatsAction(`https://github.com/${typedRepo}`)
        .then((stats) => live && setTyped({ repo: typedRepo, stats }))
        .catch(() => undefined);
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [typedRepo, savedRepo]);

  const page = draftPage(saved, draft, typed && typed.repo === typedRepo ? typed.stats : null);

  const openPart = (part: EditablePart) => setOpen((current) => (current.includes(part) ? current : [...current, part]));
  const closePart = (part: EditablePart) => {
    setOpen((current) => current.filter((p) => p !== part));
    setDraft((current) => {
      const next = { ...current };
      delete next[KEY[part]];
      return next;
    });
    requestAnimationFrame(() => document.getElementById(`edit-${part}`)?.focus({ preventScroll: true }));
  };

  return (
    <CreatorPageBody
      page={page}
      preview
      edit={(part, content) => (
        <EditFrame part={part} content={content} editing={open.includes(part)} onEdit={() => openPart(part)}>
          <PartEditor
            part={part}
            saved={saved}
            repos={repos}
            aiDrafts={aiDrafts}
            onDraft={(next) => setDraft((current) => ({ ...current, ...next }))}
            onClose={() => closePart(part)}
          />
        </EditFrame>
      )}
    />
  );
}
