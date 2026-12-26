import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** Around both pages: the receipt is the one object in the middle. */
export default function ReceiptLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center px-4 pb-16 pt-8 sm:pt-12">{children}</main>
      <SiteFooter />
    </div>
  );
}
