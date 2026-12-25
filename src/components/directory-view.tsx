import Link from "next/link";
import { retryList } from "@/app/actions/retry-list";
import { cardLines } from "@/lib/creator-card";
import { CATEGORIES, LANGUAGES, MAX_PAGE, PAGE_SIZE, QUERY_MAX, QUERY_MIN, type DirectoryEntry, type DirectoryResult, type DirectoryUnavailable } from "@/lib/directory";
import { Avatar } from "./avatar";
import { EmptyState } from "./empty-state";
import { PageTitle } from "./page-title";
import { Field, Input } from "./ui/field";
import { Select } from "./ui/select";
import { TextLink } from "./ui/text-link";

function Chip({ children }: { children: string }) {
  return <span className="rounded-full bg-lilac-soft px-2.5 py-0.5 text-[11px] font-semibold text-ink">{children}</span>;
}

function Card({ entry }: { entry: DirectoryEntry }) {
  const name = entry.displayName || entry.username;
  const lines = cardLines({ projectName: null, bio: entry.bio });
  return (
    <Link href={`/${entry.username}`} className="card flex w-full flex-col gap-3 p-5 transition hover:border-ink/40">
      <div className="flex items-center gap-3">
        <Avatar name={name} url={entry.avatarUrl} className="size-11 text-sm" />
        <div className="min-w-0">
          {/* <bdi>: a right-to-left override in a creator's name can't reorder the text around it. */}
          <p className="truncate font-semibold">
            <bdi>{entry.projectName || name}</bdi>
          </p>
          <p className="truncate text-xs text-muted">
            {entry.projectName && (
              <>
                <bdi>{name}</bdi> ·{" "}
              </>
            )}
            @{entry.username}
          </p>
        </div>
      </div>
      {lines[0] && <p className="text-sm leading-relaxed text-ink/75">{lines[0]}</p>}
      {(entry.category || entry.language) && (
        <div className="mt-auto flex flex-wrap gap-1.5">
          {entry.category && <Chip>{entry.category}</Chip>}
          {entry.language && <Chip>{entry.language}</Chip>}
        </div>
      )}
    </Link>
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
      <span className="min-w-0">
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
    <main className="wrap py-16 md:py-24">
      <PageTitle eyebrow="Directory" title="Find a project to support.">
        Projects whose creators chose to be listed. Search by name or description, or filter by category and language.
      </PageTitle>

      <div className="mt-10">
      {/* The search field has its own row until all four fit beside each other. The dropdowns share a row when both fit in it. */}
      <form action="/directory/search" role="search" className="flex flex-wrap items-start gap-3 md:flex-nowrap">
        <div className="w-full min-w-0 md:w-auto md:flex-1">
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
        <Select name="category" defaultValue={filters.category} aria-label="Category" className="flex-auto md:flex-none">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select name="language" defaultValue={filters.language} aria-label="Language" className="flex-auto md:flex-none">
          <option value="">All languages</option>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </Select>
        <button type="submit" className="btn-dark h-11 w-full py-0 sm:w-auto">Search</button>
      </form>
      </div>

      {unavailable ? (
        <EmptyState title="The directory is unavailable." hint="We couldn't load projects. Try again in a moment.">
          {/* Not an empty directory, so keep it out of the index (the page may be a cached build). */}
          <meta name="robots" content="noindex" />
          {filtered || filters.page > 1 ? (
            <Link href={pageHref(filters, filters.page)} className="link-arrow">
              Try again
            </Link>
          ) : (
            // The unfiltered page is cached, so a link back to it could show this same card again.
            <form action={retryList.bind(null, "/directory")}>
              <button type="submit" className="link-arrow cursor-pointer">
                Try again
              </button>
            </form>
          )}
        </EmptyState>
      ) : entries.length > 0 ? (
        <>
          {filtered && <Summary result={result} />}
          <ul className={`${filtered ? "mt-4" : "mt-8"} grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`}>
            {entries.map((entry) => (
              <li key={entry.username} className="flex">
                <Card entry={entry} />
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
          <Link href={filtered ? "/directory" : "/apply"} className="link-arrow">
            {filtered ? clearLabel(filters) : "Create your page"}
          </Link>
        </EmptyState>
      )}

      {(filters.page > 1 || hasNext) && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4 text-sm font-semibold">
          {filters.page > 1 ? <Link href={pageHref(filters, filters.page - 1)} className="link-arrow">Previous</Link> : <span />}
          {hasNext && <Link href={pageHref(filters, filters.page + 1)} className="link-arrow">Next</Link>}
        </nav>
      )}
    </main>
  );
}
