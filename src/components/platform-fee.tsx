import type { ReactNode } from "react";
import { useT } from "#language";

/** Keep the fee and the destination together when space allows. */
export function PlatformFee({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <p className="text-balance text-center text-sm leading-5 text-muted">
      <span className="whitespace-nowrap font-medium text-ink">{t("0% platform fee.")}</span>{" "}
      <span className="inline-block max-w-full">{children}</span>
    </p>
  );
}
