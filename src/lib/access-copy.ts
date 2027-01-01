import { EARLY_SUPPORTERS, earlyAccessOpen } from "./config";
import { ENGLISH, type T } from "./i18n/text";

/** Shared public wording, following the same switch as page creation. There are no subscriptions today. */
export function accessCopy(t: T = ENGLISH) {
  const open = earlyAccessOpen();
  const first = EARLY_SUPPORTERS.toLocaleString(t.language);
  return {
    open,
    /** How many creators get lifetime free access, as it is written: "1,000". */
    first,
    label: open ? `Lifetime free access for the first ${first} creators` : "Built for independent creators",
    offer: open
      ? t("The first {n} creators to make a page get lifetime free access to all current and future creator features, for as long as buymeatokens operates.", { n: first })
      : t("Subscriptions are not active. Your page is free for now; new pages no longer earn lifetime free access."),
    // No amount until there is something to buy.
    pricing: t("Subscriptions are not active."),
  };
}
