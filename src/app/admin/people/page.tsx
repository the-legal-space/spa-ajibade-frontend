import type { Metadata } from "next";
import { PeopleView } from "@/components/admin/page-lists";

export const metadata: Metadata = { title: "Our People" };

export default function Page() {
  return <PeopleView />;
}
