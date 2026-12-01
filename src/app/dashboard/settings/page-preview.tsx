"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CreatorPageBody, type CreatorPageModel } from "@/components/creator-page";
import { SolidGlyph } from "@/components/glyph";
import { LogoMark } from "@/components/logo";
import {
  githubRepo,
  normalizeProjectUrl,
  parseGoalPeriod,
  parseGoalUnits,
  parsePriceUsd,
  parseThankYou,
  projectNameFromUrl,
} from "@/lib/profile";
import { socialsFromForm } from "@/lib/socials";
import { previewRepoStatsAction } from "./preview-actions";

/** The saved page with the form's unsaved values on top. Invalid values fall back to what's saved. */
export function draftPage(saved: CreatorPageModel, form: FormData): CreatorPageModel {
  const name = String(form.get("displayName") ?? "").trim() || saved.name;
  const price = parsePriceUsd(form.get("price"));
  const link = normalizeProjectUrl(String(form.get("projectUrl") ?? ""));
  const projectUrl = "url" in link ? link.url : saved.projectUrl;
  const projectName = projectUrl ? String(form.get("projectName") ?? "").trim() || projectNameFromUrl(projectUrl) : null;
  const goal = parseGoalUnits(form.get("goal"));
  const period = parseGoalPeriod(form.get("goalPeriod"));
  const goalUnits = "units" in goal ? goal.units : (saved.goal?.units ?? null);
  const thanks = parseThankYou(form.get("thankYou") ?? saved.thankYou);
  const socials = socialsFromForm(form);
  const sameRepo = Boolean(projectUrl && saved.projectUrl && githubRepo(projectUrl) === githubRepo(saved.projectUrl));
  return {
    ...saved,
    name,
    unitPriceCents: price ? price * 100 : saved.unitPriceCents,
    bio: String(form.get("bio") ?? saved.bio),
    tokenUse: String(form.get("tokenUse") ?? saved.tokenUse),
    thankYou: "text" in thanks ? thanks.text : saved.thankYou,
    projectUrl,
    projectName,
    repo: sameRepo ? saved.repo : null,
    goal: goalUnits ? { units: goalUnits, reached: saved.goal?.reached ?? 0, period: ("period" in period && period.period) || (saved.goal?.period ?? "one-time") } : null,
    socials: "socials" in socials ? socials.socials : saved.socials,
  };
}

/**
 * Full-screen preview of the public page with unsaved changes, rendered by the same component as the real page.
 * Only paying is switched off.
 */
export function PagePreview({ page, onClose, onSave, returnFocusRef }: { page: CreatorPageModel; onClose: () => void; onSave: () => void; returnFocusRef: RefObject<HTMLButtonElement | null> }) {
  const [shown, setShown] = useState(page);
  const dialog = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);

  // A project link that differs from the saved one gets its GitHub numbers fetched for the preview.
  useEffect(() => {
    setShown(page);
    if (!page.projectUrl || page.repo || !githubRepo(page.projectUrl)) return;
    let live = true;
    previewRepoStatsAction(page.projectUrl)
      .then((repo) => live && setShown((p) => ({ ...p, repo })))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [page]);

  useEffect(() => {
    const element = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
      // WebKit pointer clicks need not focus buttons. Restore the actual invoker on
      // Back/Escape, but leave Save's native invalid-field focus in the editor alone.
      if (!saving.current && returnFocusRef.current?.isConnected) {
        returnFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [returnFocusRef]);

  return createPortal(
    <dialog ref={dialog} aria-modal="true" aria-label="Page preview" onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-paper p-0 text-ink open:flex open:flex-col">
      <div className="flex flex-wrap items-center gap-2 bg-night px-4 py-3 text-white sm:px-6">
        <p className="hidden min-w-0 truncate text-sm text-white/65 md:block">
          Your page with the changes you haven&apos;t saved yet. Paying is switched off here.
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-3 text-sm font-semibold transition hover:border-white/50 sm:px-4"
          >
            <SolidGlyph name="arrow-left" className="size-3.5" />
            <span className="hidden sm:inline">Back to editing</span>
            <span className="sm:hidden">Back</span>
          </button>
          <button type="button" onClick={() => { saving.current = true; dialog.current?.close(); onSave(); }} className="btn-iris h-12 gap-2 bg-iris-ink px-3 py-0 text-sm sm:px-4">
            <SolidGlyph name="check" className="size-3.5" />
            Save changes
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col">
          <header className="border-b border-line">
            <div className="wrap flex min-h-[72px] flex-wrap items-center justify-between gap-3 py-3">
              <span className="inline-flex items-center gap-2 font-display text-[17px] font-bold"><LogoMark /> buymeatokens</span>
              <span className="text-sm font-medium text-muted">Page preview</span>
            </div>
          </header>
          <main className="wrap flex-1 pb-24">
            <CreatorPageBody page={shown} preview />
          </main>
          <footer className="border-t border-line">
            <div className="wrap flex h-16 items-center justify-between text-xs text-muted">
              <span className="inline-flex items-center gap-2 font-medium text-ink">
                <LogoMark className="size-5" /> Powered by buymeatokens
              </span>
              <span>0% platform fee</span>
            </div>
          </footer>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
