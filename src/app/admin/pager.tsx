import { Button } from "@/components/ui/button";

/**
 * Previous and Next under an admin list, with where you are. Nothing while everything fits on one page. A list that isn't
 * counted says with `more` whether there is a next page, in the place of `pages`.
 */
export function Pager({ label, page, pages, more = pages !== undefined && page < pages, href }: {
  label: string; page: number; href: (page: number) => string;
} & ({ pages: number; more?: undefined } | { pages?: undefined; more: boolean })) {
  if (page <= 1 && !more) return null;
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-4 border-t border-line px-5 py-4 text-sm sm:px-6">
      {page > 1 ? <Button look="secondary" size="sm" href={href(page - 1)}>Previous</Button> : <span />}
      <span className="text-muted">{pages === undefined ? `Page ${page}` : `${page} / ${pages}`}</span>
      {more ? <Button look="secondary" size="sm" href={href(page + 1)}>Next</Button> : <span />}
    </nav>
  );
}
