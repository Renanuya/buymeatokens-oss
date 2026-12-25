import { USDC_PAUSED } from "./usdc-status";
import { hasLivePaymentMethod, type StripeMode, type User } from "./users";

/**
 * Which support a creator's page, badge, wall, goal, alerts and public lists show. A page is in test mode only while a
 * Stripe test key is all it has: once PayPal (or any other way to send real money) is connected it shows real support,
 * and test cards stay out of it. Every place that filters support by mode asks here, so they can't disagree.
 */
export function pageMode(user: Pick<User, "stripeKeyEnc" | "stripeMode" | "usdcAddress" | "paypalEmail">): StripeMode {
  return user.stripeMode === "test" && !hasLivePaymentMethod(user) ? "test" : "live";
}

/** pageMode as SQL, over the users table (`users` is its alias where the query joins it). */
export function pageModeSql(users?: string): string {
  const col = (name: string) => (users ? `${users}.${name}` : name);
  const live = [`NULLIF(${col("paypal_email")}, '') IS NOT NULL`, ...(USDC_PAUSED ? [] : [`NULLIF(${col("usdc_address")}, '') IS NOT NULL`])];
  return `(CASE WHEN ${col("stripe_mode")} = 'test' AND NOT (${live.join(" OR ")}) THEN 'test' ELSE 'live' END)`;
}
