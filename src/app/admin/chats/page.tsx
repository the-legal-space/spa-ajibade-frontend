import type { Metadata } from "next";

import { ChatsView } from "@/components/admin/chats";

export const metadata: Metadata = { title: "AI chats" };

export default function Page() {
  return <ChatsView />;
}
