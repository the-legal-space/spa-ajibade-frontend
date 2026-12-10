import type { Metadata } from "next";

import { LegalSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Legal pages" };

export default function Page() {
  return <LegalSettings />;
}
