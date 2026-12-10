import type { Metadata } from "next";

import { MenuEditor } from "@/components/admin/blocks-site";

export const metadata: Metadata = { title: "Header and menu" };

export default function Page() {
  return <MenuEditor />;
}
