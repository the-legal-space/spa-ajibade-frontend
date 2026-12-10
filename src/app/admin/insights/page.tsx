import type { Metadata } from "next";
import { InsightsView } from "@/components/admin/insights";

export const metadata: Metadata = { title: "Insights & News" };

export default function Page() {
  return <InsightsView />;
}
