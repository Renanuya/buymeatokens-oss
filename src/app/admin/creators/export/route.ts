import { isAdmin } from "@/lib/access";
import { REGISTRATIONS_PAGE_SIZE, creatorsCsv, getRegistrations, registrationFilters, registrationOverview, type Registration } from "@/lib/creator-activity";
import { getCurrentUser } from "@/lib/session";

const BATCH = 200;

/** The creators of a view as CSV, or only the picked ones (`id`, repeated). Without emails, like the list itself. */
export async function GET(req: Request) {
  if (!isAdmin(await getCurrentUser())) return new Response("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  const ids = params.getAll("id").slice(0, REGISTRATIONS_PAGE_SIZE);
  const rows: Registration[] = [];
  if (ids.length) rows.push(...(await getRegistrations(ids)));
  else {
    const filters = registrationFilters(Object.fromEntries(params));
    for (let page = 1, pages = 1; page <= pages; page++) {
      const batch = await registrationOverview(page, filters, BATCH);
      pages = batch.pages;
      rows.push(...batch.registrations);
    }
  }
  return new Response(creatorsCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="buymeatokens-creators.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
