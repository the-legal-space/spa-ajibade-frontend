import type { Metadata } from "next";

import { GeneralSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "General" };

export default function Page() {
  return <GeneralSettings />;
}
