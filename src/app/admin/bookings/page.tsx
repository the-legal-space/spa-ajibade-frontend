import type { Metadata } from "next";
import { BookingsView } from "@/components/admin/bookings";

export const metadata: Metadata = { title: "Bookings" };

export default function Page() {
  return <BookingsView />;
}
