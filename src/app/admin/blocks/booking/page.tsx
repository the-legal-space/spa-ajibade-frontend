import type { Metadata } from "next";

import { BookingSettings } from "@/components/admin/booking-settings";

export const metadata: Metadata = { title: "Discuss a Mandate booking" };

export default function Page() {
  return <BookingSettings />;
}
