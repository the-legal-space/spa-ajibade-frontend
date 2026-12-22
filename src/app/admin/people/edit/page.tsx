import type { Metadata } from "next";
import { Suspense } from "react";
import { PageEditorFromQuery } from "@/components/admin/page-editor";

export const metadata: Metadata = { title: "Edit page" };

export default function Page() {
  return (
    <Suspense>
      <PageEditorFromQuery variant="outline" />
    </Suspense>
  );
}
