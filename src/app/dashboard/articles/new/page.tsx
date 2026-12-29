import type { Metadata } from "next";
import { PageTitle } from "@/components/page-title";
import { TextLink } from "@/components/ui/text-link";
import { requireCreator } from "@/lib/session";
import { ArticleEditor } from "../article-editor";

export const metadata: Metadata = { title: "New article" };

export default async function NewArticlePage() {
  await requireCreator();
  return (
    <div className="space-y-6">
      <p><TextLink look="quiet" href="/dashboard/articles">All articles</TextLink></p>
      <PageTitle title="New article" />
      <ArticleEditor saved={{ title: "", summary: "", body: "" }} />
    </div>
  );
}
