"use client";

import { useState } from "react";
import { SolidGlyph } from "@/components/glyph";
import { parseHex } from "@/lib/look";
import { InputGroup, type FieldControl } from "./field";
import { IconButton } from "./icon-button";

/**
 * Any colour: the browser's own picker beside the colour as text, 44px high like the other fields. Spread the control
 * from `Field` as `control`. `value` is null for the site's own colour, which `fallback` shows. For one of a few colours
 * use SwatchPicker.
 */
export function ColorInput({ control, label, value, fallback, onChange }: {
  control: FieldControl;
  /** What the colour is for, in the names of the picker and of the button that clears it. */
  label: string;
  value: string | null;
  fallback: string;
  onChange: (value: string | null) => void;
}) {
  // What is typed until it is a colour, or until the value changes some other way.
  const [typed, setTyped] = useState<{ text: string; at: string | null } | null>(null);
  const text = typed && typed.at === value ? typed.text : (value ?? "");
  return (
    <InputGroup invalid={Boolean(control["aria-invalid"]) || (text !== "" && parseHex(text) === null)}>
      <input
        type="color"
        aria-label={`Pick ${label.toLowerCase()}`}
        value={value ?? fallback}
        onChange={(event) => onChange(parseHex(event.target.value))}
        className="ml-2 h-8 w-9 shrink-0 cursor-pointer rounded-lg bg-transparent"
      />
      <input
        {...control}
        value={text}
        onChange={(event) => {
          const hex = parseHex(event.target.value);
          const next = event.target.value.trim() === "" ? null : (hex ?? value);
          setTyped({ text: event.target.value, at: next });
          onChange(next);
        }}
        onBlur={() => setTyped(null)}
        placeholder="Default"
        maxLength={7}
        autoComplete="off"
        spellCheck={false}
        className="h-10.5 w-full min-w-0 bg-transparent px-2.5 text-sm text-ink outline-none placeholder:text-placeholder"
      />
      {value && (
        <IconButton size="sm" tone="plain" shape="square" label={`Clear ${label.toLowerCase()}`} type="button" onClick={() => onChange(null)} className="mr-1.5">
          <SolidGlyph name="x" />
        </IconButton>
      )}
    </InputGroup>
  );
}
