import type { Metadata } from "next";

import { BlocksView } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Shared blocks" };

export default function Page() {
  return <BlocksView />;
}
