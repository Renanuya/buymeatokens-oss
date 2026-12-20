import type { UsdcResult } from "./actions";

/** A wallet prompt can only be refused once; its message is what the supporter sees. */
export function walletError(error: unknown): string {
  return (error as { code?: number }).code === 4001
    ? "You cancelled the payment in your wallet."
    : `Your wallet couldn't send it: ${(error as { message?: string }).message ?? "unknown error"}`;
}

/**
 * The main button of the wallet flow. With no transaction hash it asks the wallet to send; once there is one, it only
 * checks that same hash, so a transfer that is still waiting for confirmation can never be sent twice. The hash is kept
 * until the check succeeds, and is never kept for a transfer the wallet refused.
 */
export async function payOrCheck(
  hash: string,
  io: { send(): Promise<string>; check(hash: string): Promise<UsdcResult>; remember(hash: string): void },
): Promise<UsdcResult & { hash?: string }> {
  let txHash = hash;
  if (!txHash) {
    try {
      txHash = await io.send();
    } catch (error) {
      return { ok: false, message: walletError(error) };
    }
    io.remember(txHash);
  }
  const res = await io.check(txHash);
  if (res.ok) io.remember("");
  return { ...res, hash: txHash };
}
