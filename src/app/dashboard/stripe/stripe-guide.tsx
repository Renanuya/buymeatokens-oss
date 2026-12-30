import type { ReactNode } from "react";
import { ArrowUpRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CopyIconButton } from "@/components/ui/copy-button";
import { appUrl } from "@/lib/config";

const KEY_NAME = "buymeatokens";

function Strong({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-ink">{children}</span>;
}

/** One thing Stripe asks for, and what to answer. `copy` puts a copy button beside the answer, for `value` when that is longer than what shows. */
function Answer({ asks, note, copy, value, children }: { asks: string; note?: string; copy?: string; value?: string; children: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-1.5">
      <dt className="min-w-0 text-muted">
        {asks}
        {note && <span className="block text-xs">{note}</span>}
      </dt>
      {/* Never narrower than its longest word: the question wraps instead. */}
      <dd className="flex items-center gap-1 text-right font-semibold text-ink">
        <span>{children}</span>
        {copy && (
          <span className="-mr-2 flex"><CopyIconButton value={value ?? children} label={copy} size="sm" tone="plain" /></span>
        )}
      </dd>
    </div>
  );
}

/** How to create a restricted Stripe key: what Stripe asks, and what to answer. Used on the Payments page and in the guided setup. */
export function StripeGuide() {
  return (
    <div className="space-y-4 text-note leading-relaxed text-muted">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="min-w-0 flex-1 basis-60">
          In Stripe, click <Strong>Create restricted key</Strong>, not the secret one. It only gets the access you give it.
        </p>
        <Button look="secondary" size="sm" href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer" className="shrink-0">
          Open Stripe <ArrowUpRight />
        </Button>
      </div>
      <dl className="divide-y divide-line border-y border-line leading-snug">
        <Answer asks="How will you be using this key?">Providing this key to a third-party application</Answer>
        <Answer asks="Name" copy="Copy name">
          {KEY_NAME}
        </Answer>
        <Answer asks="Website, if asked" copy="Copy website" value={appUrl()}>
          {new URL(appUrl()).host}
        </Answer>
        <Answer asks="Checkout Sessions" note="Search for it in the permissions list">
          Write
        </Answer>
        <Answer asks="Charges and Refunds" note="So payments you refund stop counting">
          Read
        </Answer>
        <Answer asks="All other permissions">None</Answer>
      </dl>
      <p>
        Then click <Strong>Create key</Strong> and paste it here. Copy it before you close the window: Stripe shows a live
        key only once.
      </p>
      <p>
        To try it without real money, create the key in a Stripe <Strong>sandbox</Strong> (test mode) and swap in a live one
        later.
      </p>
    </div>
  );
}
