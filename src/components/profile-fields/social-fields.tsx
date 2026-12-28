"use client";

import { useId, useState } from "react";
import { SocialIcon } from "@/components/social-icons";
import { Field, InputGroup } from "@/components/ui/field";
import { SOCIAL_NETWORKS, normalizeSocial, socialInputValue, type SocialKey, type Socials } from "@/lib/socials";

/** Raw text per network, as typed. */
export type SocialDraft = Partial<Record<SocialKey, string>>;

export function socialsFromDraft(draft: SocialDraft): Socials {
  const socials: Socials = {};
  for (const n of SOCIAL_NETWORKS) {
    const result = normalizeSocial(n.key, draft[n.key] ?? "");
    if ("url" in result && result.url) socials[n.key] = result.url;
  }
  return socials;
}

export function SocialFields({
  defaultValue,
  onValueChange,
}: {
  defaultValue: Socials;
  onValueChange?: (socials: Socials) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<SocialDraft>(() =>
    Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n.key, socialInputValue(n.key, defaultValue[n.key])])),
  );
  const [checked, setChecked] = useState<Partial<Record<SocialKey, boolean>>>({});

  return (
    // One row per network: the logo in a fixed slot, the fixed part of the address, then what the creator types.
    // The logo names the network; the label is there for screen readers.
    <div className="space-y-2">
      {SOCIAL_NETWORKS.map((n) => {
        const value = draft[n.key] ?? "";
        const result = normalizeSocial(n.key, value);
        const problem = "error" in result ? result.error : null;
        const error = checked[n.key] ? problem : null;
        const filled = value.trim() !== "" && !error;
        const inputId = `${id}-${n.key}`;
        return (
          <Field key={n.key} id={inputId} label={n.label} hideLabel error={error}>
            {(control) => (
              <InputGroup title={n.label} invalid={Boolean(error)} className="overflow-hidden">
                <span
                  className={`grid w-11 shrink-0 place-items-center self-stretch border-r transition max-[360px]:w-9 ${
                    filled ? "border-iris/25 bg-lilac-soft text-ink" : "border-line bg-paper/70 text-muted"
                  }`}
                >
                  <SocialIcon network={n.key} className="size-4" />
                </span>
                {n.prefix && (
                  // In the size of the field beside it, which is 16px on phones and touch screens (see globals.css).
                  <span className="select-none whitespace-nowrap pl-3 text-sm text-muted max-md:text-base pointer-coarse:text-base max-[360px]:pl-2">
                    {n.prefix}
                  </span>
                )}
                <input
                  {...control}
                  // A wrong link holds back Done and Save, which show its message here, under the field.
                  ref={(input) => input?.setCustomValidity(problem ?? "")}
                  onInvalid={(e) => {
                    e.preventDefault();
                    setChecked((c) => ({ ...c, [n.key]: true }));
                  }}
                  name={`social_${n.key}`}
                  value={value}
                  maxLength={200}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={n.placeholder}
                  onChange={(e) => {
                    const next = { ...draft, [n.key]: e.target.value };
                    setDraft(next);
                    onValueChange?.(socialsFromDraft(next));
                  }}
                  onBlur={() => setChecked((c) => ({ ...c, [n.key]: true }))}
                  className={`w-full min-w-0 bg-transparent py-2.5 pr-3.5 text-sm text-ink outline-none placeholder:text-placeholder max-[360px]:pr-1.5 ${n.prefix ? "" : "pl-3"}`}
                />
              </InputGroup>
            )}
          </Field>
        );
      })}
    </div>
  );
}
