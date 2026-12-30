"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CopyButton } from "@/components/ui/copy-button";
import { Message } from "@/components/form-message";
import { ArrowUpRight } from "@/components/icons";
import { PlatformFee } from "@/components/platform-fee";
import { SupporterPaymentNotice, UsdcNetworkWarning } from "@/components/payment-notices";
import { legalCopy } from "@/lib/legal/copy";
import { BASE, MICRO_PER_CENT, txUrl } from "@/lib/usdc";
import { reportVisit, visitContext } from "@/lib/visit-client";
import { confirmUsdcPayment, type UsdcResult } from "./actions";
import { forgetPending, getPending, IDLE, payOrCheck, subscribePending } from "./usdc-flow";
import { Button, Working } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Pill } from "@/components/ui/status";
import { TextButton, TextLink } from "@/components/ui/text-link";

type Eip1193 = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };

function getWallet(): Eip1193 | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { ethereum?: Eip1193 }).ethereum ?? null;
}

function usdcAmount(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

/** ABI-encodes USDC.transfer(to, amount). */
function transferData(to: string, micro: bigint): string {
  return `0xa9059cbb${to.slice(2).toLowerCase().padStart(64, "0")}${micro.toString(16).padStart(64, "0")}`;
}

async function switchToBase(wallet: Eip1193) {
  try {
    await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: BASE.hexChainId }] });
  } catch (error) {
    if ((error as { code?: number }).code !== 4902) throw error;
    await wallet.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: BASE.hexChainId,
          chainName: "Base",
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [BASE.rpcUrl],
          blockExplorerUrls: [BASE.explorer],
        },
      ],
    });
  }
}

export function UsdcPay({
  username,
  firstName,
  address,
  amountCents,
  name,
  message,
}: {
  username: string;
  firstName: string;
  address: string;
  /** null while the amount is invalid: new transfers are blocked, but a transfer already sent can still be confirmed. */
  amountCents: number | null;
  name: string;
  message: string;
}) {
  const router = useRouter();
  const [hash, setHash] = useState("");
  // A transfer being sent, or sent and not confirmed yet. Survives switching payment tabs, not a reload.
  const { sending, hash: sent } = useSyncExternalStore(
    subscribePending,
    () => getPending(username),
    () => IDLE,
  );
  const [result, setResult] = useState<(UsdcResult & { hash?: string }) | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const amount = amountCents === null ? null : usdcAmount(amountCents);
  const copy = legalCopy();

  async function confirm(txHash: string): Promise<UsdcResult> {
    setResult(null);
    setStatus("Checking the payment on Base…");
    let res: UsdcResult;
    try {
      res = await confirmUsdcPayment({ username, txHash, name, message, visit: visitContext() });
    } catch {
      res = { ok: false, message: "We couldn't check the payment. Please try again." };
    }
    setStatus(null);
    if (res.ok) {
      setHash("");
      router.refresh();
    }
    return res;
  }

  async function sendTransfer(wallet: Eip1193) {
    if (amountCents === null) throw new Error("the amount isn't valid.");
    setStatus("Confirm in your wallet…");
    const [from] = (await wallet.request({ method: "eth_requestAccounts" })) as string[];
    await switchToBase(wallet);
    return (await wallet.request({
      method: "eth_sendTransaction",
      params: [{ from, to: BASE.usdc, data: transferData(address, BigInt(amountCents) * MICRO_PER_CENT) }],
    })) as string;
  }

  async function payWithWallet() {
    const wallet = getWallet();
    if (!sent && !sending) {
      // An invalid amount stops a new transfer, never the check of one already sent.
      if (amountCents === null) return;
      reportVisit(username, "start");
      if (!wallet) {
        setResult({
          ok: false,
          message: "No browser wallet found. Send USDC from any wallet or exchange, then paste the transaction hash below.",
        });
        return;
      }
    }
    setResult(null);
    const res = await payOrCheck(username, { send: () => sendTransfer(wallet as Eip1193), check: confirm });
    setStatus(null);
    setResult(res);
  }

  // The only way back to paying while a transfer is pending, and never the main button: a failed transfer has no other exit.
  function forgetSent() {
    forgetPending(username);
    setResult(null);
  }

  const busy = status !== null || !!sending;

  return (
    <div className="mt-5 space-y-4">
      <Button look="brand" size="xl" type="button" onClick={payWithWallet} disabled={busy || (amount === null && !sent)} aria-busy={busy || undefined} className="w-full">
        {busy ? (
          <Working size="xl">{status ?? "Confirm in your wallet…"}</Working>
        ) : sent ? (
          "Check status"
        ) : (
          <>
            {amount === null ? "Pay with wallet" : `Pay ${amount} USDC with wallet`} <ArrowUpRight />
          </>
        )}
      </Button>
      {sent && (
        <p className="text-sm leading-relaxed text-muted">
          Your transfer was sent and is waiting for confirmation. Check status looks at it again; it won&apos;t open your
          wallet.{" "}
          <TextLink look="inline" href={txUrl(sent)} target="_blank" rel="noreferrer">
            View on Basescan
          </TextLink>
          . If it shows the transfer failed, you can{" "}
          <TextButton look="inline" type="button" onClick={forgetSent} disabled={busy}>
            start a new payment
          </TextButton>
          .
        </p>
      )}

      {amount !== null && (
      <Card inset="compact" className="text-sm">
        <p className="text-muted">
          Or send exactly <span className="font-semibold text-ink">{amount} USDC</span> on{" "}
          <span className="font-semibold text-ink">Base</span> to {firstName}:
        </p>
        <dl className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">{copy.usdcNetworkLabel}</dt>
            <dd>
              <Pill tone="quiet">
                <span aria-hidden className="mr-1.5 inline-block size-1.5 rounded-full bg-[#0052ff] align-middle" />
                {BASE.name}
              </Pill>
            </dd>
          </div>
          <div>
            <dt className="text-muted">{copy.usdcAddressLabel}</dt>
            {/* On narrow screens the copy button drops below, so the address isn't squeezed into a thin column. */}
            <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="min-w-[min(100%,24ch)] flex-1 break-all font-mono text-xs text-ink">{address}</span>
              <CopyButton value={address} label="Copy address" />
            </dd>
          </div>
        </dl>
        <UsdcNetworkWarning className="mt-3" />
      </Card>
      )}

      <div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reportVisit(username, "start");
            void confirm(hash).then((res) => setResult({ ...res, hash }));
          }}
        >
          <Field id="tx" label="Sent it manually? Paste the transaction hash so it shows up on this page.">
            {(control) => (
              <div className="flex gap-2">
                <Input
                  {...control}
                  value={hash}
                  onChange={(e) => setHash(e.target.value.trim())}
                  placeholder="0x…"
                  spellCheck={false}
                  autoComplete="off"
                  className="min-w-0 flex-1 font-mono"
                />
                <Button look="secondary" size="md" type="submit" disabled={busy || !hash} className="shrink-0">
                  Confirm
                </Button>
              </div>
            )}
          </Field>
        </form>
        {result && (
          <Message tone={result.ok ? "success" : "error"} role={result.ok ? "status" : "alert"} className="mt-2">
            {result.message}{" "}
            {result.hash && result.ok && (
              <TextLink look="inline" href={txUrl(result.hash)} target="_blank" rel="noreferrer">
                View on Basescan
              </TextLink>
            )}
          </Message>
        )}
      </div>

      <div>
        <PlatformFee>USDC goes straight to {firstName}&apos;s wallet.</PlatformFee>
        <SupporterPaymentNotice className="mt-2" />
      </div>
    </div>
  );
}
