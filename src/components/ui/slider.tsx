import type { CSSProperties } from "react";

/**
 * A value to drag, or to move with the arrow keys. The track fills up to the thumb; `track` draws something else on it,
 * such as the colours ColorInput slides through, and `thumb` is then the colour of the thumb.
 */
export function Slider({ label, value, min, max, step = 1, valueText, track, thumb, disabled, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** What screen readers say in place of the number. */
  valueText?: string;
  /** A CSS background. */
  track?: string;
  thumb?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const at = ((value - min) / (max - min)) * 100;
  const filled = `linear-gradient(to right, var(--color-primary) ${at}%, var(--color-track) ${at}%)`;
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={label}
      aria-valuetext={valueText}
      onChange={(event) => onChange(Number(event.target.value))}
      className="slider"
      style={{ "--slider-track": track ?? filled, "--slider-thumb": thumb ?? "var(--color-primary)" } as CSSProperties}
    />
  );
}
