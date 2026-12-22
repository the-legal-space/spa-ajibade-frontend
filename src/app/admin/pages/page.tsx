import type { Metadata } from "next";
import { OtherPagesView } from "@/components/admin/other-pages";

export const metadata: Metadata = { title: "Other pages" };

export default function Page() {
  return <OtherPagesView />;
}
