import type { Metadata } from "next";
import { MediaView } from "@/components/admin/media";

export const metadata: Metadata = { title: "Media" };

export default function Page() {
  return <MediaView />;
}
