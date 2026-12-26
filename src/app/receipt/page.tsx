import type { Metadata } from "next";
import { RECEIPT_PATH } from "@/lib/commit-receipt";
import { StartReceipt } from "./start-receipt";

const title = "Count the AI co-authors in a GitHub repo";
const description =
  "Free, no sign-in: enter a public GitHub repository and get a receipt of how many of its last 60 commits have an AI co-author line, tool by tool.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: RECEIPT_PATH },
  openGraph: { type: "website", siteName: "buymeatokens", url: RECEIPT_PATH, title: "Commit receipt", description },
};

export default function StartPage() {
  return <StartReceipt />;
}
