"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { CreatorPageBody, EDITABLE_PARTS, type CreatorPageModel, type EditablePart } from "@/components/creator-page";
import { Message } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { DescriptionField, GoalField, ProjectFields, SocialFields, ThankYouField, TokenUseField } from "@/components/profile-fields";
import { shortName } from "@/lib/format";
import type { RepoStats, RepoSuggestion } from "@/lib/github";
import { draftPage, type PageDraft } from "@/lib/page-draft";
import { githubRepo, hasProjectNameText, normalizeProjectUrl, type GoalPeriod } from "@/lib/profile";
import { updateProfileAction } from "../actions";
import { uploadAvatarAction } from "./avatar-actions";
import { previewRepoStatsAction } from "./preview-actions";
import { RowForm } from "./settings-list";

// The parts with fields that open under them (the photo and the name are edited where they are).
type FieldPart = Exclude<EditablePart, "avatar" | "name">;

const TITLES: Record<FieldPart, string> = {
  goal: "Token goal",
  project: "Project",
  about: "About",
  "token-use": "Where the tokens go",
  links: "Links",
  "thank-you": "Thank-you note",
};

const HINTS: Record<FieldPart, string> = {
  goal: "A target with a progress bar, once or every month.",
  project: "The GitHub repo people support.",
  about: "A few lines about what you're building.",
  "token-use": "What the AI tokens pay for.",
  links: "Your other profiles and your site.",
  "thank-you": "A note pinned above your supporters.",
};

// Which draft key each part fills.
const KEY: Record<EditablePart, keyof PageDraft> = {
  avatar: "avatarUrl",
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
 * Children that change size glide to it instead of jumping: a link card added, a line typed, a part opened. The box
 * only clips while it moves, so shadows and focus rings show the rest of the time.
 */
function Smooth({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = content.offsetHeight;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Resize callbacks run before paint, so the old height is back in place before the new one is ever drawn.
    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight;
      if (next === last) return;
      box.style.transition = "none";
      box.style.overflow = "hidden";
      box.style.height = `${box.style.height ? box.getBoundingClientRect().height : last}px`;
      void box.offsetHeight;
      box.style.transition = "height 320ms cubic-bezier(0.2, 0.7, 0.2, 1)";
      box.style.height = `${next}px`;
      last = next;
      clearTimeout(timer);
      timer = setTimeout(() => {
        box.style.transition = "";
        box.style.height = "";
        box.style.overflow = "";
      }, 340);
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div ref={outer}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

/**
 * A part of the page as the editor shows it, in the brand's iris. Filled: the part inside a dashed outline with room
 * around it, and a pencil on its corner. Empty: a dashed box with the part's title at its real size, what goes there,
 * and Add. Open: the part as it will look, live, with its fields folding open under it.
 */
function EditFrame({
  part,
  title,
  content,
  editing,
  onEdit,
  children,
}: {
  part: FieldPart;
  /** The heading the part has on the page, where it has one ("About"), shown at that size in the empty box. */
  title: { text: string; real: boolean };
  content: ReactNode | null;
  editing: boolean;
  onEdit: () => void;
  children: ReactNode;
}) {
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
      className={`relative scroll-mt-28 rounded-[20px] outline-2 outline-offset-[16px] transition-[outline-color] duration-300 ${outline}`}
    >
      <Smooth>
        {/* A part that appears (or goes back to its empty box) rises in, rather than swapping in a frame. */}
        <div key={content ? "part" : "empty"} className={content ? "rise-in" : ""}>
        {content ?? (
          <button
            type="button"
            id={`edit-${part}`}
            onClick={onEdit}
            disabled={editing}
            aria-expanded={editing}
            className="group flex w-full items-center gap-5 rounded-[20px] border-2 border-dashed border-iris/35 bg-lilac-soft/40 px-6 py-6 text-left transition hover:border-iris hover:bg-lilac-soft/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris disabled:cursor-default disabled:hover:border-iris/35 disabled:hover:bg-lilac-soft/40 sm:px-7"
          >
            <span className="min-w-0 flex-1">
              <span
                className={`block font-semibold tracking-tight text-ink ${title.real ? "text-2xl leading-tight sm:text-[28px]" : "text-lg leading-6"}`}
              >
                {title.text}
              </span>
              <span className="mt-1.5 block text-sm leading-5 text-muted">{HINTS[part]}</span>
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
        </div>
      </Smooth>
      {content && !editing && (
        <button
          type="button"
          id={`edit-${part}`}
          onClick={onEdit}
          aria-label={`Edit ${TITLES[part].toLowerCase()}`}
          title={`Edit ${TITLES[part].toLowerCase()}`}
          className="absolute -right-6 -top-6 z-10 grid size-9 place-items-center rounded-full bg-iris text-white shadow-[0_8px_20px_-8px_rgba(91,108,242,0.8)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris"
        >
          <SolidGlyph name="pencil" className="size-4" />
        </button>
      )}
      <div className={`expand ${styles.panel}`} data-open={editing ? "" : undefined} inert={!editing}>
        <div>
          {(editing || mounted) && (
            <div className="pt-6">
              <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_18px_40px_-30px_rgba(28,28,30,0.45)] sm:p-6">{children}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The display name, edited where it is: a click turns it into a field set in the same type, Enter or clicking away
 * saves it, Escape puts it back.
 */
function NameEditor({ saved, content, onDraft }: { saved: CreatorPageModel; content: ReactNode; onDraft: (draft: PageDraft) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(saved.name);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    const field = input.current;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [editing]);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(timer);
  }, [done]);

  const begin = () => {
    setValue(saved.name);
    setEditing(true);
  };
  const stop = () => {
    setEditing(false);
    setError(null);
    setValue(saved.name);
    onDraft({ name: undefined });
  };
  const save = () => {
    const next = value.trim();
    if (!next || next === saved.name) return stop();
    start(async () => {
      const form = new FormData();
      form.set("displayName", next);
      const answer = await updateProfileAction({}, form);
      if (answer.error) {
        setError(answer.error);
        return;
      }
      setEditing(false);
      setError(null);
      onDraft({ name: undefined });
      setDone(true);
    });
  };

  if (!editing) {
    return (
      <div id="name" className="scroll-mt-28">
        {/* Not a <button>: the name is a heading, and a heading can't sit inside one. */}
        <div
          role="button"
          tabIndex={0}
          id="edit-name"
          onClick={begin}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              begin();
            }
          }}
          title="Click to change your name"
          className="group relative block max-w-full rounded-[14px] text-left outline-2 outline-offset-[10px] outline-dashed outline-iris/40 transition-[outline-color] hover:outline-iris focus-visible:outline-iris"
        >
          {content}
          <span className="sr-only">Change your display name</span>
          <span
            aria-hidden
            className="absolute -right-5 -top-5 grid size-8 place-items-center rounded-full bg-iris text-white shadow-[0_8px_20px_-8px_rgba(91,108,242,0.8)] transition group-hover:brightness-110"
          >
            <SolidGlyph name="pencil" className="size-3.5" />
          </span>
        </div>
        {done && (
          <Message tone="success" role="status" className="mt-2">
            Saved.
          </Message>
        )}
      </div>
    );
  }
  return (
    <div id="name" className="scroll-mt-28">
      <h1 className="display rounded-[14px] text-[clamp(2rem,3vw,3rem)] outline-2 outline-offset-[10px] outline outline-iris">
        {/* The field is as wide as its text, so the name reads as the name while it's typed. */}
        <span className="inline-grid max-w-full align-baseline">
          <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre">
            {value || " "}
          </span>
          <input
            ref={input}
            value={value}
            maxLength={60}
            aria-label="Display name"
            disabled={pending}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
              onDraft({ name: e.target.value });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
              if (e.key === "Escape") stop();
            }}
            onBlur={save}
            className="col-start-1 row-start-1 w-full min-w-[2ch] bg-transparent p-0 outline-none"
          />
        </span>
        .{pending && <Spinner className="ml-3 inline size-5 align-middle text-muted" />}
      </h1>
      {error ? (
        <Message role="alert" className="mt-2">
          {error}
        </Message>
      ) : (
        <p className="mt-2 text-[13px] leading-5 text-muted">Enter saves, Esc puts it back.</p>
      )}
    </div>
  );
}

/** A photo squared from the middle and shrunk to `size` px, as WebP where the browser can make it, else JPEG. */
async function squarePhoto(file: File, size: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(size, side);
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode("image/webp", 0.86);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg", 0.88);
  if (!jpeg) throw new Error("This browser couldn't encode the photo.");
  return jpeg;
}

/** The photo with a camera on its corner: pick a photo, see it at once, and it saves as it uploads. */
function AvatarEditor({ content, onDraft }: { content: ReactNode; onDraft: (draft: PageDraft) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Use a PNG, JPEG or WebP photo.");
    if (file.size > 20_000_000) return setError("That photo is too big. Try one under 20 MB.");
    start(async () => {
      let shown: string | null = null;
      try {
        const photo = await squarePhoto(file, 512);
        shown = URL.createObjectURL(photo);
        onDraft({ avatarUrl: shown });
        const form = new FormData();
        form.set("avatar", new File([photo], photo.type === "image/webp" ? "avatar.webp" : "avatar.jpg", { type: photo.type }));
        const answer = await uploadAvatarAction(form);
        if ("error" in answer) setError(answer.error);
      } catch {
        setError("We couldn't read that photo. Try another one.");
      } finally {
        // The saved photo arrives with the page; the browser's copy has done its job.
        onDraft({ avatarUrl: undefined });
        if (shown) URL.revokeObjectURL(shown);
      }
    });
  };

  return (
    <div id="avatar" className="relative shrink-0 scroll-mt-28">
      {content}
      {pending && (
        <span className="absolute inset-0 grid place-items-center rounded-[20px] bg-white/55 sm:rounded-[26px]">
          <Spinner className="size-6 text-ink" />
        </span>
      )}
      <button
        type="button"
        id="edit-avatar"
        onClick={() => picker.current?.click()}
        disabled={pending}
        aria-label="Change your photo"
        title="Change your photo"
        className="absolute -bottom-2 -right-2 grid size-9 place-items-center rounded-full bg-iris text-white shadow-[0_8px_20px_-8px_rgba(91,108,242,0.8)] ring-4 ring-paper transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris disabled:opacity-60"
      >
        <SolidGlyph name="camera" className="size-4" />
      </button>
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && (
        <Message role="alert" className="absolute left-0 top-full z-10 mt-2 w-64">
          {error}
        </Message>
      )}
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
  part: FieldPart;
  saved: CreatorPageModel;
  repos: RepoSuggestion[];
  aiDrafts: boolean;
  onDraft: (draft: PageDraft) => void;
  onClose: () => void;
}) {
  const fields = (() => {
    switch (part) {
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
  const [open, setOpen] = useState<FieldPart[]>([]);
  const [draft, setDraft] = useState<PageDraft>({});
  const [typed, setTyped] = useState<{ repo: string; stats: RepoStats | null } | null>(null);

  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!isPart(id)) return;
      if (id !== "avatar" && id !== "name") setOpen((current) => (current.includes(id) ? current : [...current, id]));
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
  const firstName = shortName(page.name) || page.name;

  const update = (next: PageDraft) =>
    setDraft((current) => {
      const merged = { ...current, ...next };
      for (const key of Object.keys(next) as (keyof PageDraft)[]) if (next[key] === undefined) delete merged[key];
      return merged;
    });
  const openPart = (part: FieldPart) => setOpen((current) => (current.includes(part) ? current : [...current, part]));
  const closePart = (part: FieldPart) => {
    setOpen((current) => current.filter((p) => p !== part));
    update({ [KEY[part]]: undefined });
    requestAnimationFrame(() => document.getElementById(`edit-${part}`)?.focus({ preventScroll: true }));
  };

  return (
    <CreatorPageBody
      page={page}
      preview
      // Like the real page, the goal and support card stay in view while scrolling, except while the goal's fields
      // are open, which could be taller than the screen.
      pinned={!open.includes("goal")}
      edit={(part, content) => {
        if (part === "avatar") return <AvatarEditor content={content} onDraft={update} />;
        if (part === "name") return <NameEditor saved={saved} content={content} onDraft={update} />;
        const title =
          part === "about" || part === "token-use"
            ? { text: TITLES[part], real: true }
            : part === "links"
              ? { text: `Find ${firstName} on`, real: true }
              : { text: TITLES[part], real: false };
        return (
          <EditFrame part={part} title={title} content={content} editing={open.includes(part)} onEdit={() => openPart(part)}>
            <PartEditor part={part} saved={saved} repos={repos} aiDrafts={aiDrafts} onDraft={update} onClose={() => closePart(part)} />
          </EditFrame>
        );
      }}
    />
  );
}
