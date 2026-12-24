"use client";

import { useEffect, useState } from "react";
import { withoutReadmeAnswer, type ReadmeCheck } from "@/lib/readme-check";
import type { ReadmeBadgeNotice } from "@/lib/readme-badge";

/**
 * How the last "Add to README" went, with the repository it was for. The answer arrives in the page's address; it is
 * taken out of there once read, so a reload or a later save never repeats it about something else.
 */
export function useReadmeCheck(repo: string | null, notice: ReadmeBadgeNotice | null): [ReadmeCheck | null, (check: ReadmeCheck | null) => void] {
  const [check, setCheck] = useState<ReadmeCheck | null>(repo && notice ? { repo, notice } : null);
  useEffect(() => {
    if (!notice) return;
    if (repo) setCheck({ repo, notice });
    // A moment later: on a first load the router starts following the address only after this effect.
    const timer = setTimeout(() => {
      const clean = withoutReadmeAnswer(window.location.href);
      if (clean) window.history.replaceState(null, "", clean);
    });
    return () => clearTimeout(timer);
    // Only a new answer counts: `repo` is the one it came with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice]);
  return [check, setCheck];
}
