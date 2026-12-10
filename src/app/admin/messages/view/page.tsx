import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageDetail } from "@/components/admin/messages";

export const metadata: Metadata = { title: "Message" };

// One static page for every message (?id=), so it works on the static export too.
export default function Page() {
  return (
    <Suspense>
      <MessageDetail />
    </Suspense>
  );
}
