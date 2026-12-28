import { HeaderTabs } from "@/app/dashboard/dashboard-nav";

/** The admin area's tabs. Reports and alerts say how many wait for someone. */
export function AdminNav({ inline = false, reports, alerts }: { inline?: boolean; reports: number; alerts: number }) {
  return (
    <HeaderTabs
      label="Admin"
      inline={inline}
      oneRow="xl"
      items={[
        { href: "/admin", label: "Overview" },
        { href: "/admin/reports", label: "Reports", count: reports },
        { href: "/admin/creators", label: "Creators" },
        { href: "/admin/payments", label: "Payments" },
        { href: "/admin/alerts", label: "Alerts", count: alerts },
        { href: "/admin/emails", label: "Emails" },
        { href: "/admin/readme", label: "README scan" },
      ]}
    />
  );
}
