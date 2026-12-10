import type { Metadata } from "next";

import { ExportSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Export and backup" };

export default function Page() {
  return <ExportSettings />;
}
