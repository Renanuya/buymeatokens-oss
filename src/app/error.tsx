"use client";

import { CrashPage } from "@/components/crash-page";
import { SiteFooter } from "@/components/site-footer";

/** Takes the place of a page that crashed. React and Next.js have already logged the error itself. */
export default function ErrorPage() {
  return <CrashPage footer={<SiteFooter />} />;
}
