import Link from "next/link";
import { retryList } from "@/app/actions/retry-list";
import { cardLines } from "@/lib/creator-card";
import { CATEGORIES, LANGUAGES, MAX_PAGE, PAGE_SIZE, QUERY_MAX, QUERY_MIN, type DirectoryEntry, type DirectoryResult, type DirectoryUnavailable } from "@/lib/directory";
import { Avatar } from "./avatar";
import { EmptyState } from "./empty-state";
import { ArrowUpRight } from "./icons";
import { BrowsePage } from "./page-title";
import { SubmitButton } from "./submit-button";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Field, Input } from "./ui/field";
import { Select } from "./ui/select";
import { Pill } from "./ui/status";
import { TextLink } from "./ui/text-link";

function ProjectCard({ entry }: { entry: DirectoryEntry }) {
  const name = entry.displayName || entry.username;
  const lines = cardLines({ projectName: null, bio: entry.bio });
  return (
    <Card inset="none" className="@container h-full transition-colors hover:border-button-hover-edge motion-reduce:transition-none">
      <Link
        href={`/${entry.username}`}
        className="group grid h-full min-w-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[max-content] gap-3 rounded-panel p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:p-5 @xl:grid-cols-[minmax(0,1fr)_auto_auto] @xl:gap-x-5 @xl:gap-y-2"
      >
        <div className="flex items-center gap-3 big-text:col-span-full">
          <Avatar name={name} url={entry.avatarUrl} className="size-11 text-sm big-text:hidden" />
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 font-semibold leading-snug"><bdi>{entry.projectName || name}</bdi></h2>
            <p className="mt-0.5 truncate text-sm text-muted big-text:whitespace-normal big-text:[overflow-wrap:anywhere]">
              {entry.projectName && <><bdi>{name}</bdi> · </>}
              @{entry.username}
            </p>
          </div>
        </div>
        <ArrowUpRight className="col-start-2 row-start-1 size-4 self-center text-muted transition-colors group-hover:text-ink group-focus-visible:text-ink motion-reduce:transition-none @xl:col-start-3 big-text:hidden" />
        {lines[0] && <p className="col-span-full max-w-2xl text-sm leading-relaxed text-ink/75 @xl:ml-14">{lines[0]}</p>}
        {(entry.category || entry.language) && (
          <div className="col-span-full flex flex-wrap gap-2 self-end @xl:col-span-1 @xl:col-start-2 @xl:row-start-1 @xl:self-center">
            {entry.category && <Pill tone="accent">{entry.category}</Pill>}
            {entry.language && <Pill tone="quiet">{entry.language}</Pill>}
          </div>
        )}
      </Link>
    </Card>
  );
}

function pageHref(filters: DirectoryResult["filters"], page: number) {
  const params = new URLSearchParams();
  for (const key of ["q", "category", "language"] as const) if (filters[key]) params.set(key, filters[key]);
  if (page > 1) params.set("page", String(page));
  return `/directory/search?${params}`;
}

/** What a search or filter found, like "2 projects for “docs” in Web". The number is left out while there are more pages. */
function Summary({ result: { filters, entries, hasNext } }: { result: DirectoryResult }) {
  const total = hasNext || filters.page === MAX_PAGE ? null : (filters.page - 1) * PAGE_SIZE + entries.length;
  const picked = [filters.category, filters.language].filter(Boolean).join(", ");
  return (
    <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {total === null ? "Projects" : total === 1 ? "1 project" : `${total} projects`}
        {filters.q && <> for “<bdi>{filters.q}</bdi>”</>}
        {picked && ` in ${picked}`}
      </span>
      <TextLink look="inline" href="/directory">{clearLabel(filters)}</TextLink>
    </p>
  );
}

const clearLabel = (filters: DirectoryResult["filters"]) => (filters.q ? "Clear search" : "Clear filters");

/** The directory's search form and results; the plain GET form needs no client script. */
export function DirectoryView({ result }: { result: DirectoryResult | DirectoryUnavailable }) {
  const { filters } = result;
  const unavailable = "unavailable" in result;
  const { entries, hasNext } = unavailable ? { entries: [], hasNext: false } : result;
  const filtered = Boolean(filters.q || filters.category || filters.language);
  return (
    <BrowsePage title="Directory" description="Search by name or description.">
      {/* Keep the native selects wide enough for their longest option at the phone's 16px text size. */}
      <form
        action="/directory/search"
        role="search"
        className="grid grid-cols-1 items-start gap-3 min-[24.375rem]:grid-cols-2 sm:grid-cols-[1fr_1fr_auto] md:grid-cols-[minmax(0,1fr)_11rem_11rem_auto] big-text:text-sm big-text:[&_select]:pl-2"
      >
        <div className="col-span-full min-w-0 md:col-span-1">
          <Field
            id="directory-q"
            label="Search projects"
            hideLabel
            error={filters.tooShort && `Type at least ${QUERY_MIN} characters to search.`}
          >
            {(control) => (
              <Input
                {...control}
                type="search"
                name="q"
                defaultValue={filters.typed}
                maxLength={QUERY_MAX}
                placeholder="Search projects"
                className="field-fixed"
              />
            )}
          </Field>
        </div>
        <Select name="category" defaultValue={filters.category} aria-label="Category" className="min-w-0">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select name="language" defaultValue={filters.language} aria-label="Language" className="min-w-0">
          <option value="">All languages</option>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </Select>
        <Button type="submit" look="primary" size="md" className="col-span-full sm:col-span-1">Search</Button>
      </form>

      {unavailable ? (
        <EmptyState title="The directory is unavailable." hint="We couldn't load projects. Try again in a moment.">
          {/* Not an empty directory, so keep it out of the index (the page may be a cached build). */}
          <meta name="robots" content="noindex" />
          {filtered || filters.page > 1 ? (
            <Button href={pageHref(filters, filters.page)} look="primary" size="sm">
              Try again
            </Button>
          ) : (
            // The unfiltered page is cached, so a link back to it could show this same card again.
            <form action={retryList.bind(null, "/directory")}>
              <SubmitButton look="primary" size="sm" pendingText="Retrying…">
                Try again
              </SubmitButton>
            </form>
          )}
        </EmptyState>
      ) : entries.length > 0 ? (
        <>
          {filtered && <Summary result={result} />}
          <ul aria-label="Projects" className={`${filtered ? "mt-4" : "mt-6"} grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`}>
            {entries.map((entry) => (
              <li key={entry.username} className="min-w-0 only:col-span-full">
                <ProjectCard entry={entry} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState
          title={filtered ? "No projects match." : "No projects listed yet."}
          hint={
            filters.q
              ? "Try a different word, or clear the filters."
              : filtered
                ? "Try another category or language."
                : "Creators can list theirs from their page settings."
          }
        >
          {filtered ? (
            <TextLink href="/directory" look="arrow">{clearLabel(filters)}</TextLink>
          ) : (
            <Button href="/apply" look="primary" size="sm">Create your page</Button>
          )}
        </EmptyState>
      )}

      {(filters.page > 1 || hasNext) && (
        <nav aria-label="Pages" className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3 big-text:grid-cols-2">
          {filters.page > 1 && <TextLink href={pageHref(filters, filters.page - 1)} look="arrow" className="col-start-1 justify-self-start">Previous</TextLink>}
          <span className="col-start-2 justify-self-center text-sm font-medium tabular-nums text-muted big-text:col-span-full big-text:row-start-1" aria-current="page">Page {filters.page}</span>
          {hasNext && <TextLink href={pageHref(filters, filters.page + 1)} look="arrow" className="col-start-3 justify-self-end big-text:col-start-2">Next</TextLink>}
        </nav>
      )}
    </BrowsePage>
  );
}
