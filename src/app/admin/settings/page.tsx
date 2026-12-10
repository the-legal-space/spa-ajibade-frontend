import type { Metadata } from "next";
import { SettingsView } from "@/components/admin/settings";

export const metadata: Metadata = { title: "Site settings" };

export default function Page() {
  return <SettingsView />;
}
