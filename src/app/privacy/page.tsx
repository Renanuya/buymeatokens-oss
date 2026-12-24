import type { Metadata } from "next";
import { LegalMarkdown, LegalPage, legalPageParts } from "@/components/legal-document";
import { TERMS_VERSION } from "@/lib/legal/config";
import { getLegalDocument } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What buymeatokens.com collects, why, who else receives it, how long it is kept and how to delete your account.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const doc = getLegalDocument("privacy");
  const { sections, body } = legalPageParts(doc);
  return (
    <LegalPage current="/privacy" title={doc.title} version={TERMS_VERSION} sections={sections}>
      <LegalMarkdown page>{body}</LegalMarkdown>
    </LegalPage>
  );
}
