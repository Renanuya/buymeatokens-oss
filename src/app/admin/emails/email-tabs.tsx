import { TabLinks } from "@/components/ui/tab-links";

/** The two halves of the emails screen: what went out, and what the emails look like. */
export function EmailTabs({ current }: { current: "sent" | "templates" }) {
  return (
    <TabLinks
      label="Emails"
      variant="section"
      items={[
        { href: "/admin/emails", label: "Sent emails", current: current === "sent" },
        { href: "/admin/emails/templates", label: "Templates", current: current === "templates" },
      ]}
    />
  );
}
