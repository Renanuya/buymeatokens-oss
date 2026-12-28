import type { ComponentProps } from "react";
import { Status } from "@/components/ui/status";

/** Where a row stands: the colored dot with its state in words. */
export function RowStatus({ state, children }: { state: ComponentProps<typeof Status>["state"]; children: string }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><Status state={state} />{children}</span>;
}
