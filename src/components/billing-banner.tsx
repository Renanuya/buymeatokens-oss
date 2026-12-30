import type { PlanState } from "@/lib/billing";
import { Reveal } from "./reveal";
import { Notice } from "./ui/notice";

/**
 * The creator's plan on the dashboard, only when there is something to say. Lifetime free access shows nothing here:
 * the badge under the creator's name says it, and /about#lifetime-free holds the commitment.
 */
export function BillingBanner({ state }: { state: PlanState }) {
  if (state.kind === "lifetime-free") return null;

  return (
    <Reveal>
      <Notice>
        <span className="font-semibold">Subscriptions are not active.</span>{" "}
        <span className="text-muted">Your page is free for now. Every payment goes straight to you.</span>
      </Notice>
    </Reveal>
  );
}
