import type { Metadata } from "next";
import { AwardsView } from "@/components/admin/awards";

export const metadata: Metadata = { title: "Awards" };

export default function Page() {
  return <AwardsView />;
}
