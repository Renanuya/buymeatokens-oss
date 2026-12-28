import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import {
  MISSING_STEPS,
  REGISTRATION_QUERY_MAX,
  type MissingStep,
  type RegistrationFilters,
  type RegistrationSort,
} from "@/lib/creator-activity";

/** Short names for the list's filters. */
export const MISSING: Record<MissingStep, string> = {
  page: "No page yet",
  project: "No project",
  payment: "No payment method",
  readme: "README badge not found",
  email: "An email failed",
  webhook: "Webhook switched off",
  hidden: "Page hidden",
};
const SORT: Record<RegistrationSort, string> = { newest: "Newest first", oldest: "Oldest first", received: "Most received", copies: "Most badge copies" };

/** The list with these filters. */
export function registrationsHref(filters: RegistrationFilters, page = 1): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.missing) params.set("missing", filters.missing);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  return `/admin/creators${params.size ? `?${params}` : ""}`;
}

/** Search, filter and sort for the registrations. A plain GET form, like the project directory's. */
export function RegistrationSearch({ filters, missing }: { filters: RegistrationFilters; missing: Record<MissingStep, number> }) {
  return (
    // Clear is a link within the page, which keeps the form as it is. A new key starts it again with the new values.
    <form key={registrationsHref(filters)} action="/admin/creators" role="search" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
      <div className="sm:col-span-2 lg:col-span-1">
        <Input
          type="search"
          name="q"
          defaultValue={filters.q}
          maxLength={REGISTRATION_QUERY_MAX}
          placeholder="Name, GitHub login or page address"
          aria-label="Search creators"
          // An address with an email in it would sit in the browser history and in request logs.
          pattern="@?[^@]*"
          title="Emails aren't searched. Use the name, GitHub login or page address."
        />
      </div>
      <Select name="missing" defaultValue={filters.missing} aria-label="Show">
        <option value="">Everyone</option>
        {MISSING_STEPS.map((step) => (
          <option key={step} value={step}>
            {MISSING[step]} ({missing[step].toLocaleString("en-US")})
          </option>
        ))}
      </Select>
      <Select name="sort" defaultValue={filters.sort} aria-label="Sort by">
        {Object.entries(SORT).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </Select>
      <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-1">
        <Button type="submit" look="primary" size="md" className="flex-1">Search</Button>
        {(filters.q || filters.missing || filters.sort !== "newest") && (
          <TextLink href="/admin/creators" look="arrow">Clear</TextLink>
        )}
      </div>
    </form>
  );
}
