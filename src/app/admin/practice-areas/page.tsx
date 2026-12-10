import type { Metadata } from "next";
import { PracticeAreasView } from "@/components/admin/page-lists";

export const metadata: Metadata = { title: "Practice Areas" };

export default function Page() {
  return <PracticeAreasView />;
}
