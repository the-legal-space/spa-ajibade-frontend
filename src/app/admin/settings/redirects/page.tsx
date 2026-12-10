import type { Metadata } from "next";

import { RedirectSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Redirects" };

export default function Page() {
  return <RedirectSettings />;
}
