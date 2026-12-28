import { SolidGlyph } from "@/components/glyph";
import { StateTag } from "@/components/ui/status";
import type { Registration } from "@/lib/creator-activity";

export const creatorName = (user: Pick<Registration, "displayName" | "login" | "username">) =>
  user.displayName || user.login || user.username || "Creator";

export type CreatorState = { state: "good" | "warning" | "danger" | "quiet"; label: string };

/** Where the creator stands, in a few words: what an admin did first, then what is broken, then what isn't done yet. */
export function creatorState(user: Pick<Registration, "hiddenAt" | "missing" | "emailFailed">): CreatorState {
  if (user.hiddenAt !== null) return { state: "danger", label: "Hidden" };
  if (user.emailFailed) return { state: "warning", label: "Email failed" };
  if (user.missing === "payment") return { state: "warning", label: "No payment method" };
  if (user.missing === "project") return { state: "quiet", label: "No project" };
  if (user.missing === "page") return { state: "quiet", label: "No page yet" };
  return { state: "good", label: "Set up" };
}

export function CreatorTag({ value }: { value: CreatorState }) {
  return <StateTag state={value.state}>{value.label}</StateTag>;
}

const METHOD = { stripe: "Stripe", paypal: "PayPal", usdc: "USDC" } as const;

/** How a creator can be paid, as marks with their names for screen readers. */
export function MethodMarks({ methods }: { methods: Registration["methods"] }) {
  if (!methods.length) return <span className="text-muted">None</span>;
  return (
    <span className="flex gap-2 text-muted">
      {methods.map((method) => (
        <span key={method} title={METHOD[method]}>
          <SolidGlyph name={method} className="size-4" />
          <span className="sr-only">{METHOD[method]}</span>
        </span>
      ))}
    </span>
  );
}
