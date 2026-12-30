"use client";

import { useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Button, Working } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ColorInput } from "@/components/ui/color-input";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { PanelTabs } from "@/components/ui/tab-links";
import { LOOK_CHOICES, lookMoved, parseLook, type Look, type LookChoice, type LookColor } from "@/lib/look";
import { PAGE_COLORS, PALETTE } from "@/lib/palette";
import { setLookAction } from "../actions";
import { useLook } from "./preview-scope";

/** Places to start from, in the site's own colours. Each replaces everything that was picked. */
const STARTS: { name: string; look: Look }[] = [
  { name: "Ink", look: { accent: PALETTE.light.ink } },
  { name: "Iris", look: { accent: PALETTE.light.primary } },
  { name: "Lilac", look: { accent: PALETTE.light.primary, background: PALETTE.light["lilac-soft"] } },
  { name: "Terminal", look: { accent: PALETTE.light.ink, font: "mono", photo: "square", corners: "square", shape: "square" } },
];
const COLORS: Record<LookColor, { label: string; fallback: string }> = {
  accent: { label: "Accent colour", fallback: PAGE_COLORS.light.primary },
  background: { label: "Background", fallback: PAGE_COLORS.light.paper },
  background2: { label: "Second background colour", fallback: PAGE_COLORS.light.paper },
  title: { label: "Title colour", fallback: PAGE_COLORS.light.ink },
  surface: { label: "Card colour", fallback: PAGE_COLORS.light.surface },
  goal: { label: "Token goal card", fallback: PAGE_COLORS.light.night },
  button: { label: "Pay button colour", fallback: PAGE_COLORS.light.primary },
};
const FONTS = { default: "Default", serif: "Serif", mono: "Mono" };
const CHOICES: { [K in LookChoice]: { label: string; options: Record<(typeof LOOK_CHOICES)[K][number], string> } } = {
  font: { label: "Text font", options: FONTS },
  titles: { label: "Title font", options: { ...FONTS, default: "As text" } },
  photo: { label: "Photo", options: { default: "Default", square: "Square", circle: "Circle" } },
  corners: { label: "Corners", options: { default: "Default", square: "Square", round: "Round" } },
  edges: { label: "Border", options: { default: "Default", none: "None", strong: "Strong" } },
  shadows: { label: "Shadow", options: { default: "Default", none: "None", lifted: "Lifted" } },
  buttons: { label: "Pay button style", options: { default: "Filled", soft: "Soft", outline: "Outline" } },
  shape: { label: "Button shape", options: { default: "Pill", rounded: "Rounded", square: "Square" } },
};
/** One part of the page at a time, so the page under the settings stays in view. */
const PARTS = [
  { key: "page", label: "Page", colors: ["accent", "background", "background2"], choices: ["photo"] },
  { key: "text", label: "Text", colors: ["title"], choices: ["font", "titles"] },
  { key: "cards", label: "Cards", colors: ["surface", "goal"], choices: ["corners", "edges", "shadows"] },
  { key: "buttons", label: "Buttons", colors: ["button"], choices: ["buttons", "shape"] },
] as const satisfies { key: string; label: string; colors: LookColor[]; choices: LookChoice[] }[];

const same = (a: Look | null, b: Look | null) => JSON.stringify(parseLook(a)) === JSON.stringify(parseLook(b));

/** Why a colour looks different from what was picked, in the theme where it does. */
function movedHint(look: Look, key: LookColor) {
  const light = lookMoved(look, key, "light");
  const dark = lookMoved(look, key, "dark");
  if (key === "goal") return light || dark ? "Darker, so its white text stays readable." : undefined;
  if (light && dark) return "Lighter in the light theme and darker in the dark one, so text stays readable.";
  return light ? "Lighter in the light theme, so text stays readable." : dark ? "Darker in the dark theme, so text stays readable." : undefined;
}

/** The look of the creator's page. What is picked shows on the page under it at once; visitors see it after Save. */
export function LookCard({ off }: { /** An admin switched the look off. */ off: boolean }) {
  const { look, setLook, saved, setSaved } = useLook();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [part, setPart] = useState<(typeof PARTS)[number]["key"]>("page");
  const { colors, choices } = PARTS.find((p) => p.key === part)!;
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
        if (!answer.ok) return setFailed(true);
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
      <PanelTabs id="look" label="Part of the page" tabs={PARTS} current={part} panelId={() => "look-part"} onChange={setPart} />
      <div role="tabpanel" id="look-part" aria-labelledby={`look-tab-${part}`} className="grid grid-cols-1 gap-x-4 gap-y-5 @md:grid-cols-2">
        {colors.map((key: LookColor) => {
          // A second colour makes a gradient of the first.
          if (key === "background2" && !picked.background) return null;
          const { label, fallback } = COLORS[key];
          return (
            <Field key={key} id={`look-${key}`} label={label} optional={key === "background2"} hint={movedHint(picked, key)}>
              {(control) => (
                <ColorInput control={control} label={label} value={picked[key] ?? null} fallback={fallback} onChange={(hex) => change({ ...picked, [key]: hex ?? undefined })} />
              )}
            </Field>
          );
        })}
        {choices.map((key: LookChoice) => {
          const { label, options } = CHOICES[key];
          return (
            <div key={key} className="@container">
              <p className="label">{label}</p>
              <Segmented
                label={label}
                value={picked[key] ?? "default"}
                options={Object.entries(options).map(([value, name]) => ({ key: value, label: name }))}
                onChange={(value) => change({ ...picked, [key]: value } as Look)}
              />
            </div>
          );
        })}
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
