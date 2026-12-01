import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { NavigationLink } from "@/components/navigation-link";

const ITEMS: { href: string; label: string; icon: SolidGlyphName }[] = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/dashboard/analytics", label: "Analytics", icon: "chart" },
  { href: "/dashboard/settings", label: "Page", icon: "code" },
  { href: "/dashboard/stripe", label: "Payments", icon: "wallet" },
  { href: "/dashboard/account", label: "Account", icon: "user" },
];

/** The same five destinations in a phone bottom bar and a desktop header row. */
export function DashboardNav({ showAdmin = false }: { showAdmin?: boolean }) {
  const items = showAdmin ? [...ITEMS, { href: "/admin", label: "Admin", icon: "lock" as const }] : ITEMS;
  return (
    <nav aria-label="Dashboard" className="dashboard-navigation fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper lg:static lg:border-t-0">
      <div className="grid min-h-20 grid-cols-5 items-center lg:mx-auto lg:flex lg:min-h-14 lg:w-full lg:max-w-[1440px] lg:gap-2 lg:px-16">
        {items.map((item) => (
          <NavigationLink key={item.href} href={item.href} exact={item.href === "/dashboard"}
            className={`${item.href === "/admin" ? "hidden lg:flex" : "flex"} min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold text-muted transition hover:bg-lilac-soft hover:text-ink aria-[current=page]:bg-lilac-soft aria-[current=page]:text-iris-ink lg:min-h-11 lg:flex-row lg:gap-2 lg:px-4`}>
            <SolidGlyph name={item.icon} className="size-5 shrink-0 lg:size-4" />
            {item.label}
          </NavigationLink>
        ))}
      </div>
    </nav>
  );
}
