import type { Metadata } from "next";
import { BookingSettings } from "@/components/admin/booking-settings";

export const metadata: Metadata = { title: "Discuss a Mandate" };

export default function Page() {
  return <BookingSettings />;
}
