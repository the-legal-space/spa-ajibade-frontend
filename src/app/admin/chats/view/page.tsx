import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatDetail } from "@/components/admin/chats";
import { AiOff } from "@/components/admin/blocks-site";
import { AI_ASSISTANT } from "@/lib/admin/features";

export const metadata: Metadata = { title: "AI chat" };

export default function Page() {
  if (!AI_ASSISTANT) return <AiOff title="AI chats" />;
  return (
    <Suspense>
      <ChatDetail />
    </Suspense>
  );
}
