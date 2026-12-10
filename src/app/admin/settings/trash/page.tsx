import type { Metadata } from "next";

import { TrashSettings } from "@/components/admin/settings-areas";

export const metadata: Metadata = { title: "Trash" };

export default function Page() {
  return <TrashSettings />;
}
