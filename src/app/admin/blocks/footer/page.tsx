import type { Metadata } from "next";

import { FooterEditor } from "@/components/admin/blocks-site";

export const metadata: Metadata = { title: "Footer and offices" };

export default function Page() {
  return <FooterEditor />;
}
