import type { Metadata } from "next";

import { AssistantEditor } from "@/components/admin/blocks-site";

export const metadata: Metadata = { title: "SPAACO AI assistant" };

export default function Page() {
  return <AssistantEditor />;
}
