import type { Metadata } from "next";
import { ContactDirectoryEditor } from "@/components/admin/blocks";

export const metadata: Metadata = { title: "Contact directory" };

export default function Page() {
  return <ContactDirectoryEditor />;
}
