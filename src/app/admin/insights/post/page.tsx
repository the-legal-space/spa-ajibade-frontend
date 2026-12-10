import type { Metadata } from "next";
import { Suspense } from "react";
import { PostEditor } from "@/components/admin/insights";

export const metadata: Metadata = { title: "Post" };

export default function Page() {
  return (
    <Suspense>
      <PostEditor />
    </Suspense>
  );
}
