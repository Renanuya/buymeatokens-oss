import { Button } from "@/components/ui/button";

/** Previous and Next under an admin list, with where you are. Nothing while everything fits on one page. */
export function Pager({ label, page, pages, href }: { label: string; page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-4 border-t border-line px-5 py-4 text-sm sm:px-6">
      {page > 1 ? <Button look="secondary" size="sm" href={href(page - 1)}>Previous</Button> : <span />}
      <span className="text-muted">{page} / {pages}</span>
      {page < pages ? <Button look="secondary" size="sm" href={href(page + 1)}>Next</Button> : <span />}
    </nav>
  );
}
