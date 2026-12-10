import type { Metadata } from "next";
import { SimpleBlockEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Site search" };

export default function Page() {
  return <SimpleBlockEditor slug="search" />;
}
