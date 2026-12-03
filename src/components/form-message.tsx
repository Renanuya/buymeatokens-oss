import { SolidGlyph } from "./glyph";
import styles from "./payment-feedback.module.css";

export type ActionState = { error?: string; message?: string };

export function FormMessage({ state, variant = "default", id }: { state: ActionState; variant?: "default" | "payment"; id?: string }) {
  if (variant === "payment" && (state.error || state.message)) {
    const error = Boolean(state.error);
    return <div id={id} role={error ? "alert" : "status"} aria-atomic="true" className={`${styles.feedback} flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${error ? "border-red-200 bg-red-50 text-red-900" : "border-iris/25 bg-lilac-soft text-ink"}`}>
      <SolidGlyph name={error ? "info" : "check"} className={`size-4 shrink-0 ${error ? "text-red-600" : "text-iris"}`} />
      <p className="min-w-0 leading-snug">
        <span className="font-semibold">{error ? "Check your details." : "Saved."}</span>{" "}
        <span className={error ? "text-red-800" : "text-ink/75"}>{state.error || state.message?.replace(/^Saved\.\s*/, "")}</span>
      </p>
    </div>;
  }
  if (state.error) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
        {state.message}
      </p>
    );
  }
  return null;
}
