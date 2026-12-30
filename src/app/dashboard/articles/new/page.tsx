import type { Metadata } from "next";
import { requireCreator } from "@/lib/session";
import { ArticleEditor } from "../article-editor";
import { ArticlePage } from "../article-page";

export const metadata: Metadata = { title: "New article" };

export default async function NewArticlePage() {
  await requireCreator();
  return (
    <ArticlePage title="New article" line="What did building your project teach you?">
      <ArticleEditor saved={{ title: "", summary: "", body: "" }} />
    </ArticlePage>
  );
}
