"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CONSENT_FIELDS, PRIVACY_CONSENT_FIELD } from "@/lib/consent";
import { legalCopy, templateParts } from "@/lib/legal/copy";
import type { LegalDocumentKind } from "@/lib/legal/documents";
import { SolidGlyph } from "./glyph";
import { LegalReviewDialog } from "./legal-review-dialog";
import { Checkbox } from "./ui/field";

export type ConsentDocuments = Record<LegalDocumentKind, ReactNode>;

const HREF: Record<string, string> = { terms: "/terms", privacy: "/privacy" };
const LABEL: Record<string, "termsOfService" | "privacyPolicy"> = { terms: "termsOfService", privacy: "privacyPolicy" };

/**
 * New claims review each document in a modal and confirm their age. Existing creators renew their combined
 * Terms/Privacy and age confirmations with two unticked boxes.
 */
export function ConsentFields({ onChange, autoFocus = false, documents }: {
  onChange?: (ready: boolean) => void;
  autoFocus?: boolean;
  documents?: ConsentDocuments;
}) {
  const copy = legalCopy();
  const [terms, setTerms] = useState(false);
  const [age, setAge] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [reviewing, setReviewing] = useState<LegalDocumentKind | null>(null);
  useEffect(() => onChange?.(terms && age && (!documents || privacy)), [terms, age, privacy, documents, onChange]);

  return (
    <fieldset className="space-y-2.5">
      <legend className="sr-only">Terms and age confirmation</legend>
      {documents ? (
        <>
          <input type="hidden" name={CONSENT_FIELDS.terms} value={terms ? "on" : ""} />
          <input type="hidden" name={PRIVACY_CONSENT_FIELD} value={privacy ? "on" : ""} />
          {(["terms", "privacy"] as const).map((kind) => {
            const accepted = kind === "terms" ? terms : privacy;
            return (
              <button key={kind} type="button" onClick={() => setReviewing(kind)} aria-haspopup="dialog" className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${accepted ? "border-iris/50 bg-lilac-soft dark-theme:border-focus" : "border-field-edge hover:border-ink/25 dark-theme:hover:border-field-hover-edge"}`}>
                <span className="font-semibold">{copy.links[LABEL[kind]]}</span>
                <span className="flex shrink-0 items-center gap-2 text-muted">
                  {accepted ? <>Accepted <SolidGlyph name="check" className="size-4 text-accent-text" /></> : <>Read and accept <SolidGlyph name="arrow-up-right" /></>}
                </span>
              </button>
            );
          })}
          {reviewing && <LegalReviewDialog title={copy.links[LABEL[reviewing]]} onClose={() => setReviewing(null)} onAccept={() => {
            if (reviewing === "terms") setTerms(true);
            else setPrivacy(true);
            setReviewing(null);
          }}>{documents[reviewing]}</LegalReviewDialog>}
        </>
      ) : <Checkbox name={CONSENT_FIELDS.terms} required checked={terms} onChange={(e) => setTerms(e.target.checked)} autoFocus={autoFocus}>
        {templateParts(copy.consentTerms).map((part, i) =>
          "text" in part ? (
            part.text
          ) : (
            <a
              key={i}
              href={HREF[part.link]}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-ink underline underline-offset-2 hover:text-link-hover"
            >
              {copy.links[LABEL[part.link]]}
            </a>
          ),
        )}
      </Checkbox>}
      <Checkbox name={CONSENT_FIELDS.age} required checked={age} onChange={(e) => setAge(e.target.checked)}>
        {copy.consentAge}
      </Checkbox>
      {documents && <p className="text-sm leading-relaxed text-muted">
        {templateParts(copy.consentTerms).map((part) => "text" in part ? part.text : copy.links[LABEL[part.link]])}
      </p>}
    </fieldset>
  );
}
