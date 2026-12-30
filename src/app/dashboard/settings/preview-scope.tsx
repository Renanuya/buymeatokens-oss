"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Look } from "@/lib/look";

type Scope = {
  previewing: boolean;
  setPreviewing: (on: boolean) => void;
  /** The look on the page being edited, saved or not, and the one that is saved. */
  look: Look | null;
  setLook: (look: Look | null) => void;
  saved: Look | null;
  setSaved: (look: Look | null) => void;
};

const PreviewContext = createContext<Scope | null>(null);

/**
 * Shares the page editor's Preview with the rest of the Page tab, so the tab can hide what isn't on the page, and the
 * look being picked, so the page shows it at once.
 */
export function PreviewScope({ look: initial = null, children }: { look?: Look | null; children: ReactNode }) {
  const [previewing, setPreviewing] = useState(false);
  const [look, setLook] = useState(initial);
  const [saved, setSaved] = useState(initial);
  return <PreviewContext.Provider value={{ previewing, setPreviewing, look, setLook, saved, setSaved }}>{children}</PreviewContext.Provider>;
}

/**
 * What the Page tab shows that visitors never see (the address and directory settings, the Account line). Hidden
 * while previewing, so the preview is only the page as it will look.
 */
export function HiddenWhilePreviewing({ children, className = "" }: { children: ReactNode; className?: string }) {
  const scope = useContext(PreviewContext);
  return (
    <div hidden={scope?.previewing} className={className}>
      {children}
    </div>
  );
}

/** The editor's Preview switch: the Page tab's when the editor is inside a PreviewScope, its own otherwise. */
export function usePreviewing(): [boolean, (on: boolean) => void] {
  const scope = useContext(PreviewContext);
  const own = useState(false);
  return scope ? [scope.previewing, scope.setPreviewing] : own;
}

/** The look of the page being edited. Without a PreviewScope there is none to edit: the site's own. */
export function useLook(): Pick<Scope, "look" | "setLook" | "saved" | "setSaved"> {
  return useContext(PreviewContext) ?? { look: null, setLook: () => {}, saved: null, setSaved: () => {} };
}
