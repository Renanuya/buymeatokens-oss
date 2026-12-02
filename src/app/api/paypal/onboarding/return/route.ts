import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/config";
import { needsConsent } from "@/lib/consent";
import { reportError } from "@/lib/ops";
import { isPaypalMerchantId, paypalPartnerConfig, verifyPaypalSeller } from "@/lib/paypal-onboarding";
import { getCurrentUser } from "@/lib/session";
import { finishPaypalVerification, rememberPaypalCandidate } from "@/lib/users";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const result = new URL(params.get("from") === "setup" ? "/onboarding/payments" : "/dashboard/stripe", appUrl());
  const back = (status: string) => {
    result.searchParams.set("paypal", status);
    return NextResponse.redirect(result, 303);
  };
  const user = await getCurrentUser();
  if (!user?.username) return NextResponse.redirect(new URL("/login", appUrl()), 303);
  const trackingId = user.paypalTrackingId;
  const merchantId = params.get("merchantIdInPayPal");
  if (needsConsent(user) || !trackingId || params.get("merchantId") !== trackingId || !isPaypalMerchantId(merchantId)) {
    return back("pending");
  }
  if (user.paypalMerchantId === merchantId) return back("verified");
  const partner = paypalPartnerConfig();
  if (!partner) return back("retry");

  try {
    if (!await rememberPaypalCandidate(user.id, trackingId, merchantId)) return back("pending");
    if (!await verifyPaypalSeller(partner, trackingId, merchantId)) return back("pending");
    if (!await finishPaypalVerification(user.id, trackingId, merchantId)) return back("pending");
  } catch (error) {
    await reportError("[paypal onboarding] verify", error);
    return back("retry");
  }
  revalidatePath(`/${user.username}`);
  revalidatePath("/directory");
  revalidatePath("/leaderboard", "layout");
  return back("verified");
}
