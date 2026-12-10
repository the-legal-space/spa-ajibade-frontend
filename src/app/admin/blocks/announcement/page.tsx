import type { Metadata } from "next";

import { AnnouncementEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Announcement bar" };

export default function Page() {
  return <AnnouncementEditor />;
}
