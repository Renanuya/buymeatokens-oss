import { HeaderTabs } from "@/app/dashboard/dashboard-nav";

/** The admin area's tabs. Reports, articles and alerts say how many wait for someone. */
export function AdminNav({ inline = false, reports, articles, alerts }: { inline?: boolean; reports: number; articles: number; alerts: number }) {
  return (
    <HeaderTabs
      label="Admin"
      inline={inline}
      oneRow="xl"
      items={[
        { href: "/admin", label: "Overview" },
        { href: "/admin/reports", label: "Reports", count: reports },
        { href: "/admin/articles", label: "Articles", count: articles },
        { href: "/admin/creators", label: "Creators" },
        { href: "/admin/payments", label: "Payments" },
        { href: "/admin/alerts", label: "Alerts", count: alerts },
        { href: "/admin/emails", label: "Emails" },
        { href: "/admin/readme", label: "README scan" },
      ]}
    />
  );
}
