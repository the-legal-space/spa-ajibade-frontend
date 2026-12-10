import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingDetail } from "@/components/admin/booking-detail";

export const metadata: Metadata = { title: "Booking" };

// One static page for every booking (?id=), so it works on the static export too.
export default function Page() {
  return (
    <Suspense>
      <BookingDetail />
    </Suspense>
  );
}
