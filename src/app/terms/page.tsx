import type { Metadata } from "next";
import { LegalMarkdown, LegalPage, legalPageParts } from "@/components/legal-document";
import { TERMS_VERSION } from "@/lib/legal/config";
import { getLegalDocument } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using buymeatokens.com: direct payments to creators, voluntary support, taxes and acceptable use.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const doc = getLegalDocument("terms");
  const { sections, body } = legalPageParts(doc);
  return (
    <LegalPage current="/terms" title={doc.title} version={TERMS_VERSION} sections={sections}>
      <LegalMarkdown page>{body}</LegalMarkdown>
    </LegalPage>
  );
}
