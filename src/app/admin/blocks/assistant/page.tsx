import type { Metadata } from "next";

import { AiOff, AssistantEditor } from "@/components/admin/blocks-site";
import { AI_ASSISTANT } from "@/lib/admin/features";

export const metadata: Metadata = { title: "SPAACO AI assistant" };

export default function Page() {
  return AI_ASSISTANT ? <AssistantEditor /> : <AiOff title="SPAACO AI assistant" />;
}
