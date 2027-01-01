import type { ComponentProps, ReactNode } from "react";
import { useT } from "#language";
import { SolidGlyph } from "../glyph";
import { Message } from "@/components/form-message";

// Form fields. `className` is for layout only (margin, width, placement, order); colours, corners and the error look
// come from .field and .field-group in globals.css. InputGroup also takes the spacing and clipping of what it holds.

const join = (base: string, extra?: string) => (extra ? `${base} ${extra}` : base);

/** What Field hands to its control. Spread it on the input, before anything of your own. */
export type FieldControl = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/**
 * A label, its control, and the line under it: a hint, or the error in the hint's place, so the error always sits 8px
 * below the field. The control is a function, so the wiring is visible where it's used and works in server components:
 *
 *   <Field id="email" label="Email" error={error}>
 *     {(control) => <Input {...control} name="email" type="email" />}
 *   </Field>
 *
 * A message about a whole row or form isn't a field's error: put FormMessage under that row instead.
 */
export function Field({
  id,
  label,
  hideLabel = false,
  optional = false,
  hint,
  error,
  aside,
  children,
}: {
  /** The control's id. The hint and the error take theirs from it. */
  id: string;
  label: ReactNode;
  /** Keeps the label for screen readers only, when something visible (a logo, say) already names the field. */
  hideLabel?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  /** At the right end of the label's line, such as a textarea's formatting buttons. */
  aside?: ReactNode;
  children: (control: FieldControl) => ReactNode;
}) {
  const t = useT();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const name = (
    <label htmlFor={id} className={hideLabel ? "sr-only" : aside ? "label mb-0" : "label"}>
      {label}
      {optional && (
        <>
          {" "}
          <span className="font-normal text-muted">{t("(optional)")}</span>
        </>
      )}
    </label>
  );
  return (
    <div>
      {aside ? (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {name}
          {aside}
        </div>
      ) : (
        name
      )}
      {children({
        id,
        "aria-describedby": error ? errorId : hint ? hintId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <Message id={errorId} className="mt-2">
          {error}
        </Message>
      ) : hint ? (
        <p id={hintId} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A one-line text field, 44px high like the button beside it. It turns red with `aria-invalid`, which Field sets. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  if (props.type === "search") {
    return (
      <div className="relative">
        <SolidGlyph name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted big-text:hidden" />
        <input {...props} className={join("field field-fixed field-filter pl-10 big-text:pl-3.5", className)} />
      </div>
    );
  }
  return <input {...props} className={join("field field-fixed", className)} />;
}

/** A field for several lines. It can be dragged taller, never wider (the browser reset sets that). */
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={join("field block", className)} />;
}

/**
 * The edge around an input with something fixed beside it (an icon, a "$", a domain), 44px high. The input inside is a
 * plain <input> with no edge of its own, not <Input>. `invalid` only draws the edge red: the input still needs aria-invalid.
 */
export function InputGroup({ invalid = false, className, ...props }: ComponentProps<"div"> & { invalid?: boolean }) {
  // The styles look for the attribute, whatever its value, so it has to be absent when the field is fine.
  return <div {...props} data-invalid={invalid || undefined} className={join("field-group", className)} />;
}

/** The box around something to pick: a checkbox, an amount, a document to accept. It turns lilac once picked. */
export const choiceClass = (picked: boolean) =>
  `rounded-xl border transition ${picked ? "choice-selected" : "border-field-edge bg-surface hover:border-field-hover-edge"}`;

/** A checkbox in a bordered box that turns lilac when ticked; the whole box is clickable. `children` is its label. */
export function Checkbox({
  checked,
  children,
  ...props
}: Omit<ComponentProps<"input">, "type" | "className" | "checked" | "defaultChecked" | "ref"> & { checked: boolean }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 px-3.5 py-3 text-sm leading-5 ${choiceClass(checked)}`}
    >
      <input
        type="checkbox"
        {...props}
        checked={checked}
        // React resets a form after its action, and a reset takes a box back to its default. Unlike a text field's,
        // React leaves that default alone, so a ticked box would show as unticked after an answer from the server.
        ref={(box) => {
          if (box) box.defaultChecked = checked;
        }}
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
      />
      <span className="min-w-0">{children}</span>
    </label>
  );
}
