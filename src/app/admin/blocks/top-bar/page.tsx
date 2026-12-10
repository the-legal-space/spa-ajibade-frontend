import type { Metadata } from "next";
import { SimpleBlockEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Top bar" };

export default function Page() {
  return <SimpleBlockEditor slug="top-bar" />;
}
