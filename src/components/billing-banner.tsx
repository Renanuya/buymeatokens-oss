import type { PlanState } from "@/lib/billing";
import { SolidGlyph } from "./glyph";
import { Reveal } from "./reveal";
import { Card } from "./ui/card";
import { IconTile } from "./ui/icon-tile";

/**
 * The creator's plan on the dashboard, only when there is something to say. Lifetime free access shows nothing here:
 * the badge under the creator's name says it, and /about#lifetime-free holds the commitment.
 */
export function BillingBanner({ state }: { state: PlanState }) {
  if (state.kind === "lifetime-free") return null;

  return (
    <Reveal>
      <Card inset="compact" className="flex items-center gap-3.5">
        <IconTile size="sm" tone="soft">
          <SolidGlyph name="info" className="size-4" />
        </IconTile>
        <p className="min-w-0 text-sm leading-relaxed">
          <span className="font-semibold">Subscriptions are not active.</span>{" "}
          <span className="text-muted">Your page is free for now. Every payment goes straight to you.</span>
        </p>
      </Card>
    </Reveal>
  );
}
