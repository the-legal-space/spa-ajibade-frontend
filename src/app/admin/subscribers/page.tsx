import type { Metadata } from "next";
import { SubscribersView } from "@/components/admin/subscribers";

export const metadata: Metadata = { title: "Subscribers" };

export default function SubscribersPage() {
  return <SubscribersView />;
}
