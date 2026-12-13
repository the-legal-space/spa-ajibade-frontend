import type { Metadata } from "next";
import { PageListView } from "@/components/admin/page-lists";

export const metadata: Metadata = { title: "Terms & Privacy" };

export default function Page() {
  return <PageListView kind="legal" title="Terms & Privacy" meta="Changes go live once they're approved" newLabel="New legal page" intro="Each legal page has a contents list and a Last updated line that the site keeps up to date. Terms of Use and Privacy Policy are linked in the footer of every page." />;
}
