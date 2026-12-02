import { SolidGlyph } from "./glyph";
import styles from "./payment-feedback.module.css";

export type ActionState = { error?: string; message?: string };

export function FormMessage({ state, variant = "default", id }: { state: ActionState; variant?: "default" | "payment"; id?: string }) {
  if (variant === "payment" && (state.error || state.message)) {
    const error = Boolean(state.error);
    return <div id={id} role={error ? "alert" : "status"} aria-atomic="true" className={`${styles.feedback} flex items-start gap-3 rounded-xl border p-3.5 text-sm ${error ? "border-danger-border bg-danger-surface text-danger-deep" : "border-iris/25 bg-lilac-soft text-ink"}`}>
      <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${error ? "bg-surface/75 text-danger-icon" : "bg-surface/75 text-accent-text"}`}><SolidGlyph name={error ? "info" : "check"} /></span>
      <div className="min-w-0">
        <p className="font-semibold">{error ? "Check your details" : "Saved"}</p>
        <p className={`mt-1 leading-relaxed ${error ? "text-danger-strong" : "text-ink/70"}`}>{state.error || state.message?.replace(/^Saved\.\s*/, "")}</p>
      </div>
    </div>;
  }
  if (state.error) {
    return (
      <p role="alert" className="rounded-xl border border-danger-border bg-danger-surface px-3.5 py-2.5 text-sm text-danger-strong">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-xl border border-success-border bg-success-surface px-3.5 py-2.5 text-sm text-success-text">
        {state.message}
      </p>
    );
  }
  return null;
}
