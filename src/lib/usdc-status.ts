// The one switch for USDC payments. While it's on, USDC stays visible but nobody can pay with it or connect a wallet:
// saved addresses are kept, support already recorded still counts, and transfers already submitted are still re-checked.
// To resume, set it to false and update the public copy that says USDC is paused.
export const USDC_PAUSED: boolean = true;

export const USDC_PAUSED_REASON =
  "USDC payments are inactive because of legal uncertainty. There is no confirmed date for turning them back on.";
