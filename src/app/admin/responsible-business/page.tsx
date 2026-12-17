import type { Metadata } from "next";
import { PageEditor } from "@/components/admin/page-editor";
import { ResponsibleBusinessTabs } from "@/components/admin/responsible-business-nav";

export const metadata: Metadata = { title: "Responsible Business" };

export default function Page() {
  return (
    <PageEditor
      id="responsible-business"
      hideTrail
      afterHeader={<ResponsibleBusinessTabs active="landing" />}
    />
  );
}
