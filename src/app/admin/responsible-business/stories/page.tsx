import type { Metadata } from "next";
import { Suspense } from "react";
import { StoriesView } from "@/components/admin/responsible-business";

export const metadata: Metadata = { title: "Responsible Business activities" };

export default function Page() {
  return (
    <Suspense>
      <StoriesView />
    </Suspense>
  );
}
