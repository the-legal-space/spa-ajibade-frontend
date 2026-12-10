import type { Metadata } from "next";

import { NotificationSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return <NotificationSettings />;
}
