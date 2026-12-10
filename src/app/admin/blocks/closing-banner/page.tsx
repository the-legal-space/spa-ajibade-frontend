import type { Metadata } from "next";
import { SimpleBlockEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Closing banner" };

export default function Page() {
  return <SimpleBlockEditor slug="closing-banner" />;
}
