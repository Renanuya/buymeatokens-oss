import type { ComponentProps } from "react";

type SwitchProps = Omit<ComponentProps<"button">, "type" | "role" | "children" | "onChange" | "onClick" | "aria-checked" | "aria-label"> & {
  checked: boolean;
  /** Read out by screen readers; the visible text sits next to the switch. */
  label: string;
  /** Called with the value the switch should move to. */
  onChange: (checked: boolean) => void;
};

/**
 * An on/off switch. It only shows `checked`: the caller saves, and passes `disabled` while saving (the cursor waits).
 * `className` is for layout only (margin, placement).
 */
export function Switch({ checked, label, onChange, className, ...props }: SwitchProps) {
  return (
    <button
      {...props}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait ${
        checked ? "bg-switch-on" : "bg-switch-off"
      }${className ? ` ${className}` : ""}`}
    >
      <span
        aria-hidden
        className={`inline-block size-5 rounded-full shadow-raised transition-transform duration-200 ease-out ${
          checked ? "translate-x-6 bg-switch-on-thumb" : "translate-x-1 bg-switch-thumb"
        }`}
      />
    </button>
  );
}
