import { HeaderTabs } from "@/app/dashboard/dashboard-nav";

const ITEMS = [
  { href: "/admin", label: "Registrations" },
  { href: "/admin#alerts", label: "Alerts" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/emails", label: "Emails" },
  { href: "/admin/readme", label: "README scan" },
];

export function AdminNav({ inline = false }: { inline?: boolean }) {
  return <HeaderTabs label="Admin" items={ITEMS} inline={inline} />;
}
