import type { Metadata } from "next";
import { PageListView } from "@/components/admin/page-lists";

export const metadata: Metadata = { title: "Other pages" };

export default function Page() {
  return <PageListView kind="other" title="Other pages" meta="Pages that are not in the menu" newLabel="New page" intro="FAQs, Discuss a Mandate, Unsubscribe and the Page not found message. New pages start with a hero and can be added to the menu in Shared blocks." />;
}
