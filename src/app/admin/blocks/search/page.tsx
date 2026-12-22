import type { Metadata } from "next";
import { SystemPagesEditor } from "@/components/admin/blocks";

// The search texts are edited in System page texts › Search (saved with the search links); old links land there.
export const metadata: Metadata = { title: "System page texts" };

export default function Page() {
  return <SystemPagesEditor />;
}
