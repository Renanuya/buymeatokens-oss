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
    <fieldset className="min-w-0 space-y-2.5">
      <legend className="sr-only">Terms and age confirmation</legend>
      {documents ? (
        <>
          <input type="hidden" name={CONSENT_FIELDS.terms} value={terms ? "on" : ""} />
          <input type="hidden" name={PRIVACY_CONSENT_FIELD} value={privacy ? "on" : ""} />
          {(["terms", "privacy"] as const).map((kind) => {
            const accepted = kind === "terms" ? terms : privacy;
            return (
              <button key={kind} type="button" onClick={() => setReviewing(kind)} aria-haspopup="dialog" className={`flex w-full flex-wrap items-center justify-between gap-x-1.5 gap-y-1 rounded-xl border px-3.5 py-3 text-left text-sm transition max-xs:flex-col max-xs:items-start ${accepted ? "choice-selected" : "border-field-edge hover:border-field-hover-edge"}`}>
                <span className="font-semibold">{copy.links[LABEL[kind]]}</span>
                {/* Reserve the same space for both labels so the next choice stays in place. */}
                <span className="grid min-w-0 max-w-full wrap-anywhere text-muted">
                  <span aria-hidden={accepted} className="col-start-1 row-start-1 flex items-center gap-1.5 aria-hidden:invisible">
                    Read and accept <SolidGlyph name="arrow-up-right" className="size-4 shrink-0" />
                  </span>
                  <span aria-hidden={!accepted} className="col-start-1 row-start-1 flex items-center gap-1.5 xs:justify-end aria-hidden:invisible">
                    Accepted <SolidGlyph name="check" className="size-4 shrink-0 text-accent-text" />
                  </span>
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
