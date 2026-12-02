import { SolidGlyph } from "./glyph";
import styles from "./payment-feedback.module.css";

export type ActionState = { error?: string; message?: string };

export function FormMessage({ state, variant = "default", id }: { state: ActionState; variant?: "default" | "payment"; id?: string }) {
  if (variant === "payment" && (state.error || state.message)) {
    const error = Boolean(state.error);
    return <div id={id} role={error ? "alert" : "status"} aria-atomic="true" className={`${styles.feedback} flex items-start gap-3 rounded-xl border p-3.5 text-sm ${error ? "border-red-200 bg-red-50 text-red-900" : "border-iris/25 bg-lilac-soft text-ink"}`}>
      <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${error ? "bg-white/75 text-red-600" : "bg-white/75 text-iris"}`}><SolidGlyph name={error ? "info" : "check"} /></span>
      <div className="min-w-0">
        <p className="font-semibold">{error ? "Check your details" : "Saved"}</p>
        <p className={`mt-1 leading-relaxed ${error ? "text-red-800" : "text-ink/70"}`}>{state.error || state.message?.replace(/^Saved\.\s*/, "")}</p>
      </div>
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
