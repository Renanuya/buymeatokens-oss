"use client";

import { useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Button, Working } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ColorInput } from "@/components/ui/color-input";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { LOOK_CORNERS, LOOK_FONTS, lookMoved, parseLook, type Look, type LookColor } from "@/lib/look";
import { PAGE_COLORS, PALETTE } from "@/lib/palette";
import { setLookAction } from "../actions";
import { useLook } from "./preview-scope";

/** Places to start from, in the site's own colours. Each replaces everything that was picked. */
const STARTS: { name: string; look: Look }[] = [
  { name: "Ink", look: { accent: PALETTE.light.ink } },
  { name: "Iris", look: { accent: PALETTE.light.primary } },
  { name: "Lilac", look: { accent: PALETTE.light.primary, background: PALETTE.light["lilac-soft"] } },
  { name: "Terminal", look: { accent: PALETTE.light.ink, font: "mono", corners: "square" } },
];
const COLORS: { key: LookColor; label: string; fallback: string }[] = [
  { key: "accent", label: "Accent colour", fallback: PAGE_COLORS.light.primary },
  { key: "surface", label: "Card colour", fallback: PAGE_COLORS.light.surface },
  { key: "background", label: "Background", fallback: PAGE_COLORS.light.paper },
  { key: "background2", label: "Second background colour", fallback: PAGE_COLORS.light.paper },
];
const FONTS = { default: "Default", serif: "Serif", mono: "Mono" } as const;
const CORNERS = { default: "Default", square: "Square", round: "Round" } as const;

const same = (a: Look | null, b: Look | null) => JSON.stringify(parseLook(a)) === JSON.stringify(parseLook(b));

/** Why a colour looks different from what was picked, in the theme where it does. */
function movedHint(look: Look, key: LookColor) {
  if (key === "accent") return undefined;
  const light = lookMoved(look, key, "light");
  const dark = lookMoved(look, key, "dark");
  if (light && dark) return "Lighter in the light theme and darker in the dark one, so text stays readable.";
  return light ? "Lighter in the light theme, so text stays readable." : dark ? "Darker in the dark theme, so text stays readable." : undefined;
}

/** The look of the creator's page. What is picked shows on the page under it at once; visitors see it after Save. */
export function LookCard({ off }: { /** An admin switched the look off. */ off: boolean }) {
  const { look, setLook, saved, setSaved } = useLook();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const picked = look ?? {};
  const change = (next: Look) => {
    setFailed(false);
    setLook(parseLook(next));
  };
  const save = (next: Look | null) =>
    start(async () => {
      setFailed(false);
      try {
        const answer = await setLookAction(next);
        setLook(answer.look);
        setSaved(answer.look);
      } catch {
        setFailed(true);
      }
    });
  const changed = !same(look, saved);

  return (
    <div className="@container space-y-5">
      {off && (
        <Message tone="warning" role="status">
          We switched your own look off, so visitors see the normal one. What you picked is kept.
        </Message>
      )}
      <div role="group" aria-label="Start from" className="flex flex-wrap items-center gap-2">
        <span className="label mb-0">Start from</span>
        {STARTS.map((s) => (
          <Chip key={s.name} type="button" picked={same(look, s.look)} aria-pressed={same(look, s.look)} onClick={() => change(s.look)}>
            {s.name}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 @md:grid-cols-2">
        {COLORS.map(({ key, label, fallback }) =>
          // A second colour makes a gradient of the first.
          key === "background2" && !picked.background ? null : (
            <Field key={key} id={`look-${key}`} label={label} optional={key === "background2"} hint={movedHint(picked, key)}>
              {(control) => (
                <ColorInput control={control} label={label} value={picked[key] ?? null} fallback={fallback} onChange={(hex) => change({ ...picked, [key]: hex ?? undefined })} />
              )}
            </Field>
          ),
        )}
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 @md:grid-cols-2">
        <div className="@container">
          <p className="label">Font</p>
          <Segmented
            label="Font"
            value={picked.font ?? "default"}
            options={LOOK_FONTS.map((key) => ({ key, label: FONTS[key] }))}
            onChange={(font) => change({ ...picked, font: font === "default" ? undefined : font })}
          />
        </div>
        <div className="@container">
          <p className="label">Corners</p>
          <Segmented
            label="Corners"
            value={picked.corners ?? "default"}
            options={LOOK_CORNERS.map((key) => ({ key, label: CORNERS[key] }))}
            onChange={(corners) => change({ ...picked, corners: corners === "default" ? undefined : corners })}
          />
        </div>
      </div>
      <p className="text-note leading-snug text-muted">
        Your page below shows it as you pick. Visitors choose the light or the dark theme themselves, so your colours are fitted to both.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" size="sm" type="button" disabled={!changed || pending} aria-busy={pending || undefined} onClick={() => save(look)}>
          {pending ? <Working>Saving…</Working> : "Save look"}
        </Button>
        {changed && !pending && (
          <Button look="ghost" size="sm" type="button" onClick={() => setLook(saved)}>
            Undo changes
          </Button>
        )}
        {saved && !pending && (
          <Button look="ghost" size="sm" type="button" onClick={() => save(null)}>
            Reset to default
          </Button>
        )}
      </div>
      {failed && <Message role="alert">Not saved. Try again.</Message>}
    </div>
  );
}
