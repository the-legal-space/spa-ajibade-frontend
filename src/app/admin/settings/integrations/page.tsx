import type { Metadata } from "next";

import { IntegrationSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Integrations" };

export default function Page() {
  return <IntegrationSettings />;
}
