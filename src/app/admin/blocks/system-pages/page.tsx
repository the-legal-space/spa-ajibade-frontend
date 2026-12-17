import type { Metadata } from "next";
import { SystemPagesEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "System page texts" };

export default function Page() {
  return <SystemPagesEditor />;
}
