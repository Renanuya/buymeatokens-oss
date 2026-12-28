import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/theme-picker";
import { Input } from "@/components/ui/field";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { alertCount } from "@/lib/admin-panel";
import { REGISTRATION_QUERY_MAX } from "@/lib/creator-activity";
import { getCurrentUser } from "@/lib/session";
import { AdminMenu, AdminTabBar } from "./admin-nav";

/**
 * The admin area's own frame: a menu down the left on wide screens, a bar along the bottom on phones. Every page and
 * action under /admin also checks isAdmin itself.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  // A count that can't be read must not take the whole area down.
  const alerts = await alertCount().catch(() => 0);
  return (
    <div className="admin-shell min-h-dvh bg-paper lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Logo href="/admin" />
        <ThemePicker />
      </header>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-line bg-surface px-4 py-5 lg:flex">
        <div className="px-2"><Logo href="/admin" /></div>
        <form action="/admin/creators" role="search">
          <Input type="search" name="q" maxLength={REGISTRATION_QUERY_MAX} placeholder="Find a creator" aria-label="Find a creator" pattern="@?[^@]*" title="Emails aren't searched. Use the name, GitHub login or page address." />
        </form>
        <AdminMenu alerts={alerts} />
        <div className="mt-auto flex items-center justify-between gap-3 px-2">
          <TextLink look="quiet" href="/dashboard" className="inline-flex items-center gap-2"><SolidGlyph name="log-out" className="size-3.5" />Dashboard</TextLink>
          <ThemePicker />
        </div>
      </aside>
      {/* Room under the content for the bar on phones. */}
      <div className="min-w-0 pb-24 lg:pb-0">{children}</div>
      <AdminTabBar alerts={alerts} />
    </div>
  );
}
