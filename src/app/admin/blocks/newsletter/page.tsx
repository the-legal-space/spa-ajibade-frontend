import type { Metadata } from "next";
import { SimpleBlockEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Newsletter signup" };

export default function Page() {
  return <SimpleBlockEditor slug="newsletter" />;
}
