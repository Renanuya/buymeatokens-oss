import { NextResponse } from "next/server";
import { appUrl } from "@/lib/config";
import { referralCookie } from "@/lib/referral";
import { getPublicCreator } from "@/lib/page-creator";

/** Referral link: remembers who invited the visitor, then sends them to where a page starts. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const referrer = await getPublicCreator((await params).code.toLowerCase());
  const res = NextResponse.redirect(`${appUrl()}/apply`);
  if (referrer?.username) {
    const cookie = referralCookie(referrer.id);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
  }
  return res;
}
