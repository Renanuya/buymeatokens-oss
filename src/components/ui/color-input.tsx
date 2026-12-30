"use client";

import { useEffect, useRef, useState } from "react";
import { SolidGlyph } from "@/components/glyph";
import { BADGE_BACKGROUNDS, BADGE_THEMES, type BadgeTheme } from "@/lib/badge-options";
import { hexToHsl, hslToHex, type Hsl } from "@/lib/hsl";
import { parseHex } from "@/lib/look";
import { InputGroup, type FieldControl } from "./field";
import { IconButton } from "./icon-button";
import { MENU } from "./menu";
import { Slider } from "./slider";
import { SwatchPicker } from "./swatch-picker";

type Change = (value: string | null) => void;

/** The colours a README badge can have, so both offer the same ones. */
const READY = BADGE_THEMES.map((key) => ({ key, label: `${key[0].toUpperCase()}${key.slice(1)}`, ring: "ring-1 ring-inset ring-field-edge" }));

/** A colour as text. Keeps what is typed until it is a colour, or until the value changes some other way. */
function useHexText(value: string | null, onChange: Change) {
  const [typed, setTyped] = useState<{ text: string; at: string | null } | null>(null);
  const text = typed && typed.at === value ? typed.text : (value ?? "");
  return {
    invalid: text !== "" && parseHex(text) === null,
    input: {
      value: text,
      onChange: (event: { target: { value: string } }) => {
        const next = event.target.value.trim() === "" ? null : (parseHex(event.target.value) ?? value);
        setTyped({ text: event.target.value, at: next });
        onChange(next);
      },
      onBlur: () => setTyped(null),
      maxLength: 7,
      autoComplete: "off",
      spellCheck: false,
      className: "h-10.5 w-full min-w-0 bg-transparent px-2.5 text-sm text-ink outline-none placeholder:text-placeholder",
    },
  };
}

/** What is in the panel: the site's own colours, a slider for each side of a colour, and its code. */
function ColorPanel({ value, fallback, onChange }: { value: string | null; fallback: string; onChange: Change }) {
  const hex = value ?? fallback;
  // The sliders keep their own place: gray has no hue and black no strength, so hex alone would lose where they were.
  const [kept, setKept] = useState<{ hsl: Hsl; hex: string } | null>(null);
  const hsl = kept?.hex === hex ? kept.hsl : hexToHsl(hex);
  const code = useHexText(value, onChange);
  const slide = (part: Partial<Hsl>) => {
    const next = { ...hsl, ...part };
    const to = hslToHex(next);
    setKept({ hsl: next, hex: to });
    onChange(to);
  };
  const through = (...steps: Hsl[]) => `linear-gradient(to right, ${steps.map(hslToHex).join(", ")})`;
  const sliders = [
    { key: "h", label: "Hue", max: 360, unit: "°", track: through(...[0, 60, 120, 180, 240, 300, 360].map((h) => ({ h, s: 100, l: 50 }))) },
    { key: "s", label: "Strength", max: 100, unit: "%", track: through({ ...hsl, s: 0 }, { ...hsl, s: 100 }) },
    { key: "l", label: "Lightness", max: 100, unit: "%", track: through({ ...hsl, l: 0 }, { ...hsl, l: 50 }, { ...hsl, l: 100 }) },
  ] as const;

  return (
    <div className="@container space-y-3 p-2.5">
      <SwatchPicker
        label="Ready colours"
        value={BADGE_THEMES.find((key) => BADGE_BACKGROUNDS[key] === value) ?? null}
        options={READY}
        colors={BADGE_BACKGROUNDS}
        onChange={(key: BadgeTheme) => onChange(BADGE_BACKGROUNDS[key])}
      />
      <div>
        {sliders.map(({ key, label, max, unit, track }) => (
          <div key={key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
            <span aria-hidden className="text-sm text-muted">{label}</span>
            <Slider label={label} min={0} max={max} value={Math.round(hsl[key])} valueText={`${Math.round(hsl[key])}${unit}`} track={track} thumb={hex} onChange={(to) => slide({ [key]: to })} />
          </div>
        ))}
      </div>
      <InputGroup invalid={code.invalid}>
        <input {...code.input} aria-label="Colour code" aria-invalid={code.invalid || undefined} placeholder={fallback} />
      </InputGroup>
    </div>
  );
}

const GAP = 8;

/**
 * Any colour: a swatch that opens the colour panel, beside the colour as text, 44px high like the other fields. Spread
 * the control from `Field` as `control`. `value` is null for the site's own colour, which `fallback` shows. For one of a
 * few colours use SwatchPicker.
 */
export function ColorInput({ control, label, value, fallback, onChange }: {
  control: FieldControl;
  /** What the colour is for, in the names of the panel and of the button that clears it. */
  label: string;
  value: string | null;
  fallback: string;
  onChange: Change;
}) {
  const field = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const code = useHexText(value, onChange);
  const name = `Pick ${label.toLowerCase()}`;
  const panelId = `${control.id}-panel`;

  // A native popover lies over everything, so the card around the field can't cut it off, and closes by itself on Escape
  // or a click elsewhere. Only its place is ours: under the field, or over it where there is more room.
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const [at, box] = [field.current!.getBoundingClientRect(), panel.current!];
      // As wide as the field, within what the panel's own parts need.
      box.style.width = `${Math.min(320, Math.max(272, at.width))}px`;
      const width = document.documentElement.clientWidth;
      const below = window.innerHeight - at.bottom;
      const up = below < box.offsetHeight + GAP && at.top > below;
      const top = up ? Math.max(GAP - window.scrollY, at.top - box.offsetHeight - GAP) : at.bottom + GAP;
      box.style.left = `${window.scrollX + Math.max(GAP, Math.min(at.left, width - box.offsetWidth - GAP))}px`;
      box.style.top = `${window.scrollY + top}px`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);

  return (
    <>
      <InputGroup ref={field} invalid={Boolean(control["aria-invalid"]) || code.invalid}>
        <button
          type="button"
          popoverTarget={panelId}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={name}
          title={name}
          className="group/swatch grid h-10.5 w-12 shrink-0 cursor-pointer place-items-center rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        >
          <span className="block h-7 w-8 rounded-lg ring-1 ring-inset ring-field-edge transition group-hover/swatch:ring-field-hover-edge" style={{ backgroundColor: value ?? fallback }} />
        </button>
        <input {...control} {...code.input} placeholder="Default" />
        {value && (
          <IconButton size="sm" tone="plain" shape="square" label={`Clear ${label.toLowerCase()}`} type="button" onClick={() => onChange(null)} className="mr-1.5">
            <SolidGlyph name="x" />
          </IconButton>
        )}
      </InputGroup>
      <div
        ref={panel}
        id={panelId}
        popover="auto"
        role="dialog"
        aria-label={name}
        onToggle={(event) => setOpen(event.newState === "open")}
        className={`${MENU} absolute inset-auto m-0 text-ink`}
      >
        {open && <ColorPanel value={value} fallback={fallback} onChange={onChange} />}
      </div>
    </>
  );
}
