import type { Metadata } from "next";
import { Suspense } from "react";
import { MessagesView } from "@/components/admin/messages";

export const metadata: Metadata = { title: "Messages" };

// The open message is ?id= on this same page, so it works on the static export too.
export default function Page() {
  return (
    <Suspense>
      <MessagesView />
    </Suspense>
  );
}
