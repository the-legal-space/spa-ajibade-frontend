import type { Metadata } from "next";

import { ChatsView } from "@/components/admin/chats";
import { AiOff } from "@/components/admin/blocks-site";
import { AI_ASSISTANT } from "@/lib/admin/features";

export const metadata: Metadata = { title: "AI chats" };

export default function Page() {
  return AI_ASSISTANT ? <ChatsView /> : <AiOff title="AI chats" />;
}
