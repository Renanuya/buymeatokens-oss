import { describe, expect, it, vi } from "vitest";
import { payOrCheck } from "../src/app/[username]/usdc-flow";

const HASH = `0x${"ab".repeat(32)}`;
const PENDING = { ok: false, message: "We can't find this transaction on Base yet. Wait a minute and try again." };
const DONE = { ok: true, message: "Thank you!" };

/** A wallet that counts how many transfers it was asked to send. */
function setup(check = vi.fn().mockResolvedValue(PENDING), send = vi.fn().mockResolvedValue(HASH)) {
  let hash = "";
  const remember = vi.fn((h: string) => (hash = h));
  const press = () => payOrCheck(hash, { send, check, remember });
  return { send, check, remember, press, hash: () => hash };
}

describe("USDC wallet flow", () => {
  it("keeps the hash while the transfer is pending, and checks it instead of sending again", async () => {
    const t = setup();
    expect((await t.press()).hash).toBe(HASH);
    expect(t.hash()).toBe(HASH);
    await t.press();
    await t.press();
    expect(t.send).toHaveBeenCalledTimes(1);
    expect(t.check.mock.calls).toEqual([[HASH], [HASH], [HASH]]);
  });

  it("checks the same hash again after a failed status call", async () => {
    const check = vi.fn().mockResolvedValueOnce({ ok: false, message: "We couldn't check the payment." }).mockResolvedValue(DONE);
    const t = setup(check);
    await t.press();
    expect(t.hash()).toBe(HASH);
    expect((await t.press()).ok).toBe(true);
    expect(t.send).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenLastCalledWith(HASH);
  });

  it("forgets the hash once the payment is counted, so a new payment sends again", async () => {
    const t = setup(vi.fn().mockResolvedValue(DONE));
    await t.press();
    expect(t.hash()).toBe("");
    await t.press();
    expect(t.send).toHaveBeenCalledTimes(2);
  });

  it("does not enter the pending state when the wallet prompt is rejected", async () => {
    const send = vi.fn().mockRejectedValue({ code: 4001, message: "User rejected" });
    const t = setup(undefined, send);
    const res = await t.press();
    expect(res).toEqual({ ok: false, message: "You cancelled the payment in your wallet." });
    expect(t.remember).not.toHaveBeenCalled();
    expect(t.check).not.toHaveBeenCalled();
    await t.press();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("reports other wallet errors without keeping a hash", async () => {
    const t = setup(undefined, vi.fn().mockRejectedValue(new Error("chain not supported")));
    expect((await t.press()).message).toBe("Your wallet couldn't send it: chain not supported");
    expect(t.hash()).toBe("");
  });
});
