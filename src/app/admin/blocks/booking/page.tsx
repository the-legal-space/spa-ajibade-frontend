import type { Metadata } from "next";

import { BookingSettings } from "@/components/admin/booking-settings";

// Kept for old links: Discuss a Mandate now has its own page in the sidebar (/admin/discuss/).
export const metadata: Metadata = { title: "Discuss a Mandate" };

export default function Page() {
  return <BookingSettings />;
}
