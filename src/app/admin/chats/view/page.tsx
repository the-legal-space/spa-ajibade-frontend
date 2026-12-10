import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatDetail } from "@/components/admin/chats";

export const metadata: Metadata = { title: "AI chat" };

export default function Page() {
  return (
    <Suspense>
      <ChatDetail />
    </Suspense>
  );
}
