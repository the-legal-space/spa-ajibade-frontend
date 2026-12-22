import type { Metadata } from "next";
import { Suspense } from "react";
import { StoryEditor } from "@/components/admin/responsible-business";

export const metadata: Metadata = { title: "Responsible Business activity" };

export default function Page() {
  return (
    <Suspense>
      <StoryEditor />
    </Suspense>
  );
}
