"use client";

import { useEffect, useRef, useState } from "react";
import { SolidGlyph } from "@/components/glyph";
import { Message } from "@/components/form-message";
import { CheckDot } from "@/components/icons";
import { SocialIcon } from "@/components/social-icons";
import { choiceClass, Field, Input, InputGroup } from "@/components/ui/field";
import type { RepoSuggestion } from "@/lib/github";
import { PROJECT_REPOS_ERROR, type RepoSearchResult } from "@/lib/repo-search";
import { PROJECT_NAME_MAX_LENGTH, normalizeProjectUrl, projectNameFromUrl, suggestedProjectName } from "@/lib/profile";
import { Chip } from "@/components/ui/chip";
import { TextButton } from "@/components/ui/text-link";

export type ProjectValue = { url: string; name: string };

export function ProjectFields({
  defaultUrl,
  defaultName,
  repos,
  onValueChange,
  searchEnabled = false,
  reposError = null,
  error = null,
}: {
  defaultUrl: string;
  defaultName: string;
  repos: RepoSuggestion[];
  onValueChange?: (value: ProjectValue) => void;
  searchEnabled?: boolean;
  reposError?: string | null;
  /** The server's answer about the project, shown under the row like a wrong link. */
  error?: string | null;
}) {
  const [url, setUrl] = useState(defaultUrl);
  const [name, setName] = useState(defaultName);
  // Until the creator types a name, the name follows the link (repo name or site host).
  const [nameTouched, setNameTouched] = useState(Boolean(defaultName));
  const [search, setSearch] = useState("");
  // The link is checked once the creator leaves the field, so half-typed links don't flash an error.
  const [linkTouched, setLinkTouched] = useState(false);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<RepoSearchResult>({ repos, error: reposError ?? undefined });
  const [loading, setLoading] = useState(false);
  const query = search.trim();

  useEffect(() => {
    if (!searchEnabled) return;
    if (!query && !retry) {
      setResult({ repos, error: reposError ?? undefined });
      setLoading(false);
      return;
    }
    let live = true;
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/github/repos?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const next = await response.json() as RepoSearchResult;
        if (live) setResult(response.ok && Array.isArray(next.repos) ? next : { repos: [], error: next.error || PROJECT_REPOS_ERROR });
      } catch {
        if (live) setResult({ repos: [], error: PROJECT_REPOS_ERROR });
      } finally {
        if (live) setLoading(false);
      }
    }, 300);
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, retry, repos, reposError, searchEnabled]);

  const autoName = (value: string) => {
    const normalized = normalizeProjectUrl(value);
    return "url" in normalized && normalized.url ? projectNameFromUrl(normalized.url) : "";
  };
  const update = (next: ProjectValue) => {
    setUrl(next.url);
    setName(next.name);
    onValueChange?.(next);
  };
  const picked = (() => {
    const normalized = normalizeProjectUrl(url);
    return "url" in normalized ? normalized.url : null;
  })();
  const shown = [...(searchEnabled ? result.repos : repos)].sort((a, b) => b.stars - a.stars).slice(0, 3);
  const suggestion = suggestedProjectName((searchEnabled ? result.repos : repos).find((repo) => repo.url.toLowerCase() === picked?.toLowerCase())?.name || autoName(url));
  const linkCheck = url.trim() ? normalizeProjectUrl(url) : null;
  const linkProblem = linkCheck && "error" in linkCheck ? linkCheck.error : null;
  const linkError = linkTouched ? linkProblem : null;
  const rowError = linkError ?? error;
  // A wrong link holds back the form's save, Enter included (Skip still skips), so the only message is the one below
  // the field. An empty or fixed link clears it.
  const linkRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    linkRef.current?.setCustomValidity(linkProblem ?? "");
  }, [linkProblem]);
  // Offered only when it would change something.
  const offer = searchEnabled && suggestion && suggestion !== name.trim() ? suggestion : null;

  return (
    <div className="space-y-5">
      {searchEnabled && <div>
        <Field id="repo-search" label="Search your repos">
          {(control) => <Input {...control} type="search" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} maxLength={80} autoComplete="off" placeholder="Search by repository name" aria-describedby="repo-search-status" />}
        </Field>
        <div id="repo-search-status" aria-live="polite" className={result.error || loading || !shown.length ? "mt-2" : "sr-only"}>
          {result.error && !loading ? (
            <Message>
              {result.error}
              {/* Only a failed load can be retried; "sign in again" or a too-long search can't. */}
              {result.error === PROJECT_REPOS_ERROR && (
                <>
                  {" "}
                  <TextButton look="inline" type="button" onClick={() => setRetry((value) => value + 1)}>
                    Try again
                  </TextButton>{" "}
                  or paste a link.
                </>
              )}
            </Message>
          ) : loading || !shown.length ? (
            <p className="text-note leading-5 text-muted">{loading ? "Searching your repos…" : "No repos found. Try another search or paste a link."}</p>
          ) : null}
        </div>
      </div>}
      {!loading && shown.length > 0 && (
        <div>
          <p id="repos-label" className="label">
            Pick one of your repos
          </p>
          <div role="radiogroup" aria-labelledby="repos-label" className="space-y-2">
            {shown.map((r) => {
              const active = picked?.toLowerCase() === r.url.toLowerCase();
              return (
                <label
                  key={r.url}
                  className={`relative flex w-full items-center gap-3 px-3.5 py-2.5 text-left has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${choiceClass(active)}`}
                >
                  {/* Native radios: one Tab stop, arrows move and pick. `form` points at no form, so the group is
                      never submitted (the link field below is what gets saved) and stays out of the settings form's
                      changed-values check. */}
                  <input
                    type="radio"
                    name="repo-pick"
                    form="repo-pick-unsubmitted"
                    value={r.url}
                    checked={active}
                    onChange={() => update({ url: r.url, name: searchEnabled ? name : nameTouched && name ? name : suggestedProjectName(r.name) })}
                    className="sr-only"
                  />
                  <SocialIcon network="github" className="size-4 shrink-0 text-ink" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.name}</span>
                    <span className="block truncate text-xs text-muted">{r.description || r.url.replace("https://", "")}</span>
                  </span>
                  {(searchEnabled || r.stars > 0) && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-muted">
                      <SolidGlyph name="star" className="size-3" />
                      {r.stars.toLocaleString("en-US")}
                    </span>
                  )}
                  <CheckDot on={active} />
                </label>
              );
            })}
          </div>
        </div>
      )}
      {/* The row's message goes under the link on phones and under both fields from sm up, never in the link's
          narrow column. */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] sm:gap-x-3">
        <div className="order-1">
          <div className={`mb-1.5 flex items-center ${searchEnabled ? "sm:min-h-8" : ""}`}>
            <label htmlFor="projectUrl" className="label mb-0">
              {shown.length > 0 ? "Or paste a GitHub link" : "GitHub repository"}
            </label>
          </div>
          <InputGroup invalid={Boolean(linkError)}>
            <SolidGlyph name="link" className="ml-3.5 size-4 shrink-0 text-muted" />
            <input
              id="projectUrl"
              name="projectUrl"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              maxLength={300}
              value={url}
              onChange={(e) => update({ url: e.target.value, name: searchEnabled || nameTouched ? name : autoName(e.target.value) })}
              ref={linkRef}
              onBlur={() => setLinkTouched(true)}
              onInvalid={(event) => {
                // Our message under the field instead of the browser's bubble, and the cursor back in the link.
                event.preventDefault();
                setLinkTouched(true);
                event.currentTarget.focus();
              }}
              placeholder="github.com/you/project"
              aria-invalid={linkError ? true : undefined}
              aria-describedby={rowError ? "projectUrl-error" : undefined}
              // A set height, like the name's field beside it: stretched, the browser puts its text 1px higher.
              className="h-10.5 w-full min-w-0 bg-transparent px-2.5 text-sm text-ink outline-none placeholder:text-placeholder"
            />
          </InputGroup>
        </div>
        <div className="order-3 mt-5 sm:order-2 sm:mt-0">
          {/* Where a name can be offered, this row is as high as its chip from the start, and so is the one beside it: the
              fields stay level and nothing moves when the chip comes in. */}
          <div className={`mb-1.5 flex min-w-0 items-center justify-between gap-2 ${searchEnabled ? "min-h-8" : ""}`}>
            <label htmlFor="projectName" className="label mb-0 shrink-0">
              Project name
            </label>
            {offer && (
              <Chip
                type="button"
                title={`Use ${offer}`}
                onClick={() => {
                  setNameTouched(true);
                  update({ url, name: offer });
                }}
                className="min-w-0"
              >
                <span className="truncate">{offer}</span>
              </Chip>
            )}
          </div>
          <Input
            id="projectName"
            name="projectName"
            maxLength={PROJECT_NAME_MAX_LENGTH}
            value={name}
            onChange={(e) => {
              setNameTouched(true);
              update({ url, name: e.target.value });
            }}
            placeholder={searchEnabled ? "Your project name" : "tiny-llm"}
          />
        </div>
        {rowError && (
          <Message id="projectUrl-error" role={linkError ? undefined : "alert"} className="order-2 mt-2 sm:order-3 sm:col-span-2">
            {rowError}
          </Message>
        )}
      </div>
    </div>
  );
}
