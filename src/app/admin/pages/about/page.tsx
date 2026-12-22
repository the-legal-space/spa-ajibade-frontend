import type { Metadata } from "next";
import { PageEditor } from "@/components/admin/page-editor";

export const metadata: Metadata = { title: "About Us" };

export default function Page() {
  return <PageEditor id="about" variant="outline" />;
}
