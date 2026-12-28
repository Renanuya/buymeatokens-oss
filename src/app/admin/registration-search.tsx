import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { REGISTRATION_QUERY_MAX, type MissingStep, type RegistrationFilters, type RegistrationSort } from "@/lib/creator-activity";

/** Short names for the views of the list. */
export const MISSING: Record<MissingStep, string> = {
  page: "No page yet",
  project: "No project",
  payment: "No payment method",
  readme: "No README badge",
  email: "Email failed",
  webhook: "Webhook off",
  hidden: "Hidden",
};
const SORT: Record<RegistrationSort, string> = {
  newest: "Newest first", oldest: "Oldest first", received: "Most received", support: "Latest support", visitors: "Most visitors", copies: "Most badge copies",
};

/** The list with these filters. `open` is the creator shown beside it. */
export function registrationsHref(filters: RegistrationFilters, page = 1, open?: string): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.missing) params.set("missing", filters.missing);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  if (open) params.set("open", open);
  return `/admin/creators${params.size ? `?${params}` : ""}`;
}

/** Search and sort for the creators. A plain GET form, like the project directory's; it stays in the current view. */
export function RegistrationSearch({ filters }: { filters: RegistrationFilters }) {
  return (
    // Clear is a link within the page, which keeps the form as it is. A new key starts it again with the new values.
    <form key={registrationsHref(filters)} action="/admin/creators" role="search" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:w-auto">
      {filters.missing && <input type="hidden" name="missing" value={filters.missing} />}
      <div className="col-span-2 sm:w-64">
        <Input
          type="search"
          name="q"
          defaultValue={filters.q}
          maxLength={REGISTRATION_QUERY_MAX}
          placeholder="Name, login or page address"
          aria-label="Search creators"
          // An address with an email in it would sit in the browser history and in request logs.
          pattern="@?[^@]*"
          title="Emails aren't searched. Use the name, GitHub login or page address."
        />
      </div>
      {/* On wide screens the table's headings sort it; the choice stays in the form, out of sight. */}
      <Select name="sort" className="md:hidden" defaultValue={filters.sort} aria-label="Sort by">
        {Object.entries(SORT).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </Select>
      <Button type="submit" look="secondary" size="md" className="md:hidden">Apply</Button>
    </form>
  );
}
