"use client";

import { useState, type ReactNode } from "react";
import { LinkText } from "@/components/copy-field";
import { CopyIconButton } from "@/components/ui/copy-button";
import { SolidGlyph } from "@/components/glyph";
import { SocialIcon } from "@/components/social-icons";
import { InputGroup } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon-tile";
import { tagName } from "@/lib/visit-source";

// Places that don't tell the browser where a visit came from (apps, email), so the link has to say it.
const PLACES: { tag: string; label: string; icon: ReactNode }[] = [
  { tag: "discord", label: "Discord", icon: <SocialIcon network="discord" className="size-4 text-[#5865f2]" /> },
  { tag: "youtube", label: "YouTube", icon: <SocialIcon network="youtube" className="size-4 text-[#ff0000]" /> },
  { tag: "x", label: "X", icon: <SocialIcon network="x" className="size-4 text-ink" /> },
  { tag: "linkedin", label: "LinkedIn", icon: <SocialIcon network="linkedin" className="size-4 text-ink" /> },
  { tag: "reddit", label: "Reddit", icon: <SolidGlyph name="reddit" className="size-4 text-ink" /> },
  { tag: "newsletter", label: "Newsletter", icon: <SolidGlyph name="at-sign" className="size-4 text-ink" /> },
];

/** A ready link for each place the creator posts their page. Visits through it show up under that place's name. */
export function ShareLinks({ pageUrl, display }: { pageUrl: string; display: string }) {
  const [name, setName] = useState("");
  const custom = name.replace(/[-_]+$/, "");
  return (
    <ul className="mt-4 space-y-2">
      {PLACES.map((place) => (
        <li key={place.tag} className="flex h-15 items-center gap-3 rounded-xl border border-line px-3">
          <IconTile size="sm" tone="quiet">{place.icon}</IconTile>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-5">{place.label}</span>
            <LinkText className="text-xs text-muted">
              <span>{display}</span>
              <span>?ref={place.tag}</span>
            </LinkText>
          </span>
          <CopyIconButton value={`${pageUrl}?ref=${place.tag}`} label={`Copy the ${place.label} link`} size="md" />
        </li>
      ))}
      <li>
        <InputGroup className="h-15 gap-3 px-3">
          <IconTile size="sm" tone="quiet"><SolidGlyph name="pencil" /></IconTile>
          <span className="min-w-0 flex-1">
            <input
              value={name}
              onChange={(e) => setName(tagName(e.target.value))}
              placeholder="Name another place"
              aria-label="Name a place to get its link"
              spellCheck={false}
              autoComplete="off"
              className="block w-full bg-transparent text-sm font-semibold leading-5 text-ink outline-none placeholder:font-medium placeholder:text-placeholder"
            />
            {custom ? (
              <LinkText className="text-xs text-muted">
                <span>{display}</span>
                <span>?ref={custom}</span>
              </LinkText>
            ) : (
              <span className="block truncate text-xs text-muted">Podcast, Slack, a talk…</span>
            )}
          </span>
          {custom && <CopyIconButton value={`${pageUrl}?ref=${custom}`} label="Copy this link" size="md" />}
        </InputGroup>
      </li>
    </ul>
  );
}
