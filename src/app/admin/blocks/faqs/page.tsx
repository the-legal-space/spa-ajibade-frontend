import type { Metadata } from "next";

import { FaqsEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "FAQs" };

export default function Page() {
  return <FaqsEditor />;
}
