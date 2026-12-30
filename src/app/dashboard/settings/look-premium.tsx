"use client";

import { Message } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions, DIALOG_BODY } from "@/components/ui/dialog";
import { Heading } from "@/components/ui/heading";
import { TextLink } from "@/components/ui/text-link";
import { EARLY_SUPPORTERS } from "@/lib/config";

const FIRST = EARLY_SUPPORTERS.toLocaleString("en-US");

/** Shown once to an early supporter, the first time they open Look. */
export function LookIntro({ onClose }: { onClose: () => void }) {
  return (
    <Dialog aria-labelledby="look-intro-title" aria-describedby="look-intro-body" onClose={onClose} className="max-w-sm">
      <div className={DIALOG_BODY}>
        <Heading id="look-intro-title" size="card">A premium feature, free for you</Heading>
        <p id="look-intro-body" className="mt-2 text-sm leading-relaxed text-muted">
          Giving your page its own look is normally a paid feature. You&apos;re an early supporter, one of our first {FIRST} creators, so
          it&apos;s free for you for as long as buymeatokens operates.
        </p>
        <DialogActions>
          <Button look="primary" size="sm" type="button" onClick={onClose}>Start</Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/** What a creator without premium sees in the row. There is no way to pay for it yet, so it doesn't offer one. */
export function LookLocked() {
  return (
    <Message tone="info">
      Your own colours, fonts, cards and buttons are a premium feature. It&apos;s free for{" "}
      <TextLink look="inline" href="/about#lifetime-free">early supporters</TextLink>, our first {FIRST} creators. Other pages can&apos;t get it
      yet.
    </Message>
  );
}
